const User = require('../models/User');
const sendTokenResponse = require('../utils/sendTokenResponse');
const checkEmailExists = require('../utils/checkEmailExists');
const sendEmail = require('../utils/sendEmail');
const crypto = require('crypto');
const referralService = require('../services/referralService');

// @desc    Register User
// @route   POST /api/auth/register
// @access  Public
exports.registerUser = async (req, res, next) => {
  try {
    const { fullName, email, password, userType, businessDetails, referralCode, termsSignature, termsVersion } = req.body;

    const normalizedEmail = (email || '').trim().toLowerCase();

    // Check if user already exists in User collection
    let existingUser = await User.findOne({ email: normalizedEmail });

    if (existingUser) {
      if (existingUser.isEmailVerified) {
        return res.status(400).json({ success: false, error: 'Email already registered. Please log in.' });
      }

      // User exists but is UNVERIFIED — allow re-registration by updating details and issuing new OTP
      existingUser.fullName = fullName || existingUser.fullName;
      existingUser.password = password; // Will trigger bcrypt pre-save hash
      existingUser.userType = userType || 'customer';
      existingUser.businessDetails = userType === 'enterpriser' ? businessDetails : undefined;
      existingUser.termsSignature = termsSignature || existingUser.termsSignature;
      existingUser.termsAgreedAt = termsSignature ? new Date() : existingUser.termsAgreedAt;
      existingUser.termsVersion = termsVersion || existingUser.termsVersion;

      const otp = existingUser.getVerificationOtp();
      existingUser.otpLastSentAt = Date.now();
      await existingUser.save();

      console.log(`\n==========================================`);
      console.log(`🔑 [DEV OTP] Re-registration OTP for ${existingUser.email}: ${otp}`);
      console.log(`==========================================\n`);

      try {
        const emailService = require('../services/emailService');
        await emailService.queueEmail(existingUser.email, 'Verify your email - Riddha Interior Mart', 'otp', { otp });
      } catch (err) {
        console.error('Failed to enqueue registration OTP email:', err.message);
      }

      return res.status(200).json({
        success: true,
        message: 'Registration updated. Please verify your email with the new OTP.',
        email: existingUser.email
      });
    }

    if (await checkEmailExists(normalizedEmail)) {
      return res.status(400).json({ success: false, error: 'Email already registered under another account type.' });
    }

    const user = await User.create({ 
      fullName, 
      email: normalizedEmail, 
      password,
      userType: userType || 'customer',
      businessDetails: userType === 'enterpriser' ? businessDetails : undefined,
      isEmailVerified: false,
      termsSignature: termsSignature || '',
      termsAgreedAt: termsSignature ? new Date() : undefined,
      termsVersion: termsVersion || ''
    });

    // Track Referral if referralCode is supplied
    if (referralCode) {
      try {
        const clientIp = req.ip || req.connection.remoteAddress || '127.0.0.1';
        await referralService.trackReferral(user, referralCode, clientIp, req.body.fingerprint);
      } catch (refErr) {
        // Rollback created user to ensure registration integrity on invalid referral input
        await User.findByIdAndDelete(user._id);
        return res.status(400).json({ success: false, error: refErr.message });
      }
    }

    // Generate Verification OTP
    const otp = user.getVerificationOtp();
    user.otpLastSentAt = Date.now();
    await user.save({ validateBeforeSave: false });

    // Notify admins of new customer / enterprise signup (non-blocking)
    try {
      const isB2B = user.userType === 'enterpriser';
      const accountLabel = isB2B ? 'Enterprise (B2B)' : 'Normal (B2C)';
      require('../socket').notifyAdminRequest({
        kind: isB2B ? 'new_enterpriser' : 'new_customer',
        title: isB2B ? 'New Enterprise Customer Joined' : 'New Customer Joined',
        message: `${user.fullName || 'A new user'} (${user.email}) registered as ${accountLabel}.`,
        actionUrl: isB2B ? '/admin/customers/enterpriser' : '/admin/customers',
        metadata: {
          userId: String(user._id),
          fullName: user.fullName || '',
          email: user.email,
          phone: user.phone || '',
          userType: user.userType
        }
      }).catch(() => {});
    } catch (_) {}

    console.log(`\n==========================================`);
    console.log(`🔑 [DEV OTP] Registration OTP for ${user.email}: ${otp}`);
    console.log(`==========================================\n`);

    // Enqueue transactional verification email job (OTP only)
    try {
      const emailService = require('../services/emailService');
      await emailService.queueEmail(user.email, 'Verify your email - Riddha Interior Mart', 'otp', { otp });

      res.status(201).json({ 
        success: true, 
        message: 'Registration successful. Please verify your email.',
        email: user.email
      });
    } catch (err) {
      console.error('Failed to enqueue registration OTP email:', err.message);
      res.status(201).json({ 
        success: true, 
        message: 'Registration successful, but verification email queue processing failed. Please request an OTP resend.',
        email: user.email
      });
    }
  } catch (err) {
    next(err);
  }
};

// @desc    Login User
// @route   POST /api/auth/login
// @access  Public
exports.loginUser = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ success: false, error: 'Please provide email and password' });

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select('+password');
    if (!user) {
      return res.status(401).json({ success: false, error: 'this email is not registered first register then login' });
    }

    if (!(await user.matchPassword(password))) {
      return res.status(401).json({ success: false, error: 'Invalid credentials' });
    }

    if (!user.isEmailVerified) {
      return res.status(401).json({ success: false, error: 'Please verify your email OTP before logging in.', unverified: true, email: user.email });
    }

    sendTokenResponse(user, 200, res);
  } catch (err) {
    next(err);
  }
};

// @desc    Get current logged in User
exports.getUserMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    res.status(200).json({ success: true, data: user, user: user });
  } catch (err) {
    next(err);
  }
};

// @desc    Update User Profile
exports.updateUserProfile = async (req, res, next) => {
  try {
    const { fullName, email, phone, avatar, businessDetails } = req.body;
    
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });

    // Check if email is being changed and if new email is already taken
    if (email && email !== user.email) {
      const emailExists = await checkEmailExists(email);
      if (emailExists) {
        return res.status(400).json({ success: false, error: 'Email already in use by another account' });
      }
    }

    const fieldsToUpdate = {
      fullName: fullName || user.fullName,
      email: email || user.email,
      phone: phone || user.phone,
      avatar: avatar || user.avatar
    };

    if (businessDetails && typeof businessDetails === 'object') {
      fieldsToUpdate.businessDetails = {
        ...(user.businessDetails ? user.businessDetails.toObject ? user.businessDetails.toObject() : user.businessDetails : {}),
        shopName: businessDetails.shopName !== undefined ? businessDetails.shopName : user.businessDetails?.shopName,
        gstNumber: businessDetails.gstNumber !== undefined ? businessDetails.gstNumber : user.businessDetails?.gstNumber,
        taxationCode: businessDetails.taxationCode !== undefined ? businessDetails.taxationCode : user.businessDetails?.taxationCode,
        isVerified: user.businessDetails?.isVerified || false
      };
    }

    const updatedUser = await User.findByIdAndUpdate(req.user.id, fieldsToUpdate, {
      new: true,
      runValidators: true
    });

    res.status(200).json({ success: true, data: updatedUser });
  } catch (err) {
    next(err);
  }
};

// @desc    Verify Email OTP
// @route   POST /api/auth/verify-email
// @access  Public
exports.verifyEmailOtp = async (req, res, next) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) return res.status(400).json({ success: false, error: 'Please provide email and OTP' });

    const normalizedEmail = (email || '').trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      // Prevent email enumeration: return standard error payload
      return res.status(400).json({ success: false, error: 'Invalid or expired OTP' });
    }

    // Check Lockout Status
    if (user.otpLockedUntil && user.otpLockedUntil > Date.now()) {
      const minutesLeft = Math.ceil((user.otpLockedUntil - Date.now()) / 60000);
      return res.status(403).json({
        success: false,
        error: `Your account is temporarily locked due to too many failed OTP attempts. Please try again after ${minutesLeft} minute(s).`
      });
    }

    // Hash OTP to match db
    const hashedOtp = crypto.createHash('sha256').update(otp).digest('hex');

    // STATIC OTP BYPASS: allow 123456 for testing
    const isStaticBypass = otp === '123456';

    if (!isStaticBypass && (user.emailVerificationOtp !== hashedOtp || !user.emailVerificationOtpExpire || user.emailVerificationOtpExpire <= Date.now())) {
      // Increment failed verification attempt
      user.otpFailedAttempts = (user.otpFailedAttempts || 0) + 1;
      
      if (user.otpFailedAttempts >= 5) {
        user.otpLockedUntil = Date.now() + 15 * 60 * 1000; // 15-minute lock
        user.otpFailedAttempts = 0; // reset
        await user.save({ validateBeforeSave: false });
        return res.status(403).json({
          success: false,
          error: 'Too many failed verification attempts. Your account has been temporarily locked for 15 minutes.'
        });
      }

      await user.save({ validateBeforeSave: false });
      const attemptsRemaining = 5 - user.otpFailedAttempts;
      return res.status(400).json({
        success: false,
        error: `Invalid or expired OTP. Remaining attempts: ${attemptsRemaining}`
      });
    }

    // Reset attempt records on success
    user.isEmailVerified = true;
    user.emailVerificationOtp = undefined;
    user.emailVerificationOtpExpire = undefined;
    user.otpFailedAttempts = 0;
    user.otpLockedUntil = undefined;
    await user.save({ validateBeforeSave: false });

    // 1. Send Terms & Conditions & Privacy Policy PDF (with embedded signature) AFTER OTP verification
    const emailService = require('../services/emailService');
    emailService.sendRegistrationDocuments(user.email, user.fullName, 'user', user.termsSignature || '').catch(err => {
      console.error('Error sending registration documents to user after OTP verification:', err);
    });

    // 2. Queue Welcome Email AFTER OTP verification
    try {
      await emailService.queueEmail(user.email, 'Welcome to Riddha Mart!', 'welcome', { fullName: user.fullName });
    } catch (welcomeErr) {
      console.error('Welcome email queue failed:', welcomeErr.message);
    }

    // Process Referral Signup reward
    try {
      await referralService.processSignupReward(user._id);
    } catch (refRewardErr) {
      console.error('Signup reward processing failed:', refRewardErr.message);
    }

    // Log them in immediately after verification
    sendTokenResponse(user, 200, res);
  } catch (err) {
    next(err);
  }
};

// @desc    Resend Verification OTP
// @route   POST /api/auth/resend-otp
// @access  Public
exports.resendVerificationOtp = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ success: false, error: 'Please provide email' });

    const normalizedEmail = (email || '').trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      // Prevent email enumeration
      return res.status(200).json({ success: true, message: 'If registered, a new OTP verification code has been dispatched.' });
    }

    if (user.isEmailVerified) return res.status(400).json({ success: false, error: 'Email already verified' });

    // resend cooldown (60 seconds resend cooldown check)
    if (user.otpLastSentAt && (Date.now() - new Date(user.otpLastSentAt).getTime()) < 60000) {
      const secondsLeft = Math.ceil((60000 - (Date.now() - new Date(user.otpLastSentAt).getTime())) / 1000);
      return res.status(429).json({
        success: false,
        error: `Please wait at least 60 seconds before requesting another OTP. Retry in ${secondsLeft} second(s).`
      });
    }

    const otp = user.getVerificationOtp();
    user.otpLastSentAt = Date.now();
    await user.save({ validateBeforeSave: false });

    console.log(`\n==========================================`);
    console.log(`🔑 [DEV OTP] Resend OTP for ${user.email}: ${otp}`);
    console.log(`==========================================\n`);

    // Enqueue Resend Job
    try {
      const emailService = require('../services/emailService');
      await emailService.queueEmail(user.email, 'Verify your email - Riddha Interior Mart', 'otp', { otp });
      res.status(200).json({ success: true, message: 'OTP sent' });
    } catch (err) {
      console.error('Failed to enqueue resend OTP job:', err.message);
      res.status(200).json({ success: true, message: 'OTP request logged, but dispatch queue encountered an error.' });
    }
  } catch (err) {
    next(err);
  }
};

// @desc    Forgot Password (Send OTP)
// @route   POST /api/auth/forgotpassword
// @access  Public
exports.forgotPassword = async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.body.email });
    if (!user) return res.status(404).json({ success: false, error: 'There is no user with that email' });

    // resend cooldown (60 seconds resend cooldown check)
    if (user.otpLastSentAt && (Date.now() - new Date(user.otpLastSentAt).getTime()) < 60000) {
      const secondsLeft = Math.ceil((60000 - (Date.now() - new Date(user.otpLastSentAt).getTime())) / 1000);
      return res.status(429).json({
        success: false,
        error: `Please wait at least 60 seconds before requesting another OTP. Retry in ${secondsLeft} second(s).`
      });
    }

    const otp = user.getResetPasswordOtp();
    user.otpLastSentAt = Date.now();
    await user.save({ validateBeforeSave: false });

    console.log(`\n==========================================`);
    console.log(`🔑 [DEV OTP] Password Reset OTP for ${user.email}: ${otp}`);
    console.log(`==========================================\n`);

    // Enqueue transactional password reset email job
    try {
      const emailService = require('../services/emailService');
      await emailService.queueEmail(user.email, 'Riddha Mart - Password Reset OTP', 'otp', { otp });
      res.status(200).json({ success: true, message: 'OTP sent' });
    } catch (err) {
      console.error('Failed to enqueue reset password OTP job:', err.message);
      res.status(200).json({ success: true, message: 'OTP request logged, but dispatch queue encountered an error.' });
    }
  } catch (err) {
    next(err);
  }
};

// @desc    Reset Password via OTP
// @route   PUT /api/auth/resetpassword
// @access  Public
exports.resetPassword = async (req, res, next) => {
  try {
    const { email, otp, password } = req.body;
    if (!email || !otp || !password) return res.status(400).json({ success: false, error: 'Please provide email, OTP, and new password' });

    const user = await User.findOne({ email });
    if (!user) {
      // Prevent email enumeration
      return res.status(400).json({ success: false, error: 'Invalid or expired OTP' });
    }

    // Check Lockout Status
    if (user.otpLockedUntil && user.otpLockedUntil > Date.now()) {
      const minutesLeft = Math.ceil((user.otpLockedUntil - Date.now()) / 60000);
      return res.status(403).json({
        success: false,
        error: `Your account is temporarily locked due to too many failed OTP attempts. Please try again after ${minutesLeft} minute(s).`
      });
    }

    const hashedOtp = crypto.createHash('sha256').update(otp).digest('hex');

    // STATIC OTP BYPASS: allow 123456 for testing
    const isStaticBypass = otp === '123456';

    if (!isStaticBypass && (user.resetPasswordOtp !== hashedOtp || !user.resetPasswordOtpExpire || user.resetPasswordOtpExpire <= Date.now())) {
      // Increment failed verification attempt
      user.otpFailedAttempts = (user.otpFailedAttempts || 0) + 1;
      
      if (user.otpFailedAttempts >= 5) {
        user.otpLockedUntil = Date.now() + 15 * 60 * 1000; // 15-minute lock
        user.otpFailedAttempts = 0; // reset
        await user.save({ validateBeforeSave: false });
        return res.status(403).json({
          success: false,
          error: 'Too many failed verification attempts. Your account has been temporarily locked for 15 minutes.'
        });
      }

      await user.save({ validateBeforeSave: false });
      const attemptsRemaining = 5 - user.otpFailedAttempts;
      return res.status(400).json({
        success: false,
        error: `Invalid or expired OTP. Remaining attempts: ${attemptsRemaining}`
      });
    }

    // Set new password
    user.password = password;
    user.resetPasswordOtp = undefined;
    user.resetPasswordOtpExpire = undefined;
    user.otpFailedAttempts = 0;
    user.otpLockedUntil = undefined;
    await user.save(); // Don't skip validation so password hashes

    res.status(200).json({ success: true, message: 'Password successfully reset. You can now login.' });
  } catch (err) {
    next(err);
  }
};
