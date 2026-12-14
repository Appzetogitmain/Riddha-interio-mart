import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiX, FiSend, FiUser, FiCompass,
  FiShoppingBag, FiTruck, FiCornerDownRight, FiCheckCircle,
  FiAlertCircle, FiLogIn, FiHelpCircle, FiFileText, FiDollarSign,
  FiBox, FiShield, FiCheckSquare, FiList, FiMic, FiMicOff,
  FiVolume2, FiVolumeX, FiZap, FiArrowUpRight, FiRotateCcw
} from 'react-icons/fi';
import { LuCrown, LuSparkles } from 'react-icons/lu';
import { useUser } from '../data/UserContext';
import api from '../../../shared/utils/api';
import toast from 'react-hot-toast';
import TejasAvatar from './TejasAvatar';
import { useVoiceRecognition } from '../hooks/useVoiceRecognition';
import SubscriptionModal from './SubscriptionModal';
import B2CSubscriptionModal from './B2CSubscriptionModal';

/**
 * Detect user conversational emotion or intent
 */
const detectUserIntent = (text) => {
  if (!text) return null;
  const lower = text.toLowerCase().trim();

  // Goodbye intent
  if (
    /^(bye|goodbye|see you|tata|alvida|cya)\b/i.test(lower) ||
    lower.includes('goodbye') ||
    lower.includes('bye tejas') ||
    lower.includes('bye bye')
  ) {
    return 'goodbye';
  }

  // Friendly / Emotional / Gratitude intent
  if (
    lower.includes('thank you') ||
    lower.includes('thanks') ||
    lower.includes('dhanyawad') ||
    lower.includes('shukriya') ||
    lower.includes('love you') ||
    lower.includes('awesome') ||
    lower.includes('great job') ||
    lower.includes('you are amazing') ||
    lower.includes('helpful') ||
    lower.includes('superb')
  ) {
    return 'love';
  }

  // Okay / Confirmation intent
  if (
    /^(okay|ok|sure|done|alright|theek hai|got it|cool)\b/i.test(lower) ||
    lower === 'ok' ||
    lower === 'okay' ||
    lower === 'done' ||
    lower === 'sure'
  ) {
    return 'okay';
  }

  return null;
};

/**
 * Detect assistant response emotion based on payload and conversational context
 */
const detectResponseEmotion = (resData, userIntent) => {
  if (userIntent === 'goodbye') return 'goodbye';
  if (userIntent === 'love') return 'love';
  if (userIntent === 'okay') return 'okay';

  // Explicit expression returned from backend AI service
  if (resData?.expression && resData.expression !== 'idle') {
    const rawExpr = String(resData.expression).toLowerCase().trim();
    if (['happy', 'okay', 'excited', 'thinking', 'sad', 'confused', 'love', 'goodbye', 'surprised', 'celebrating', 'assisted'].includes(rawExpr)) {
      return rawExpr === 'assisted' ? 'okay' : rawExpr;
    }
  }

  // Handover / Support ticket / human assistance
  if (
    resData?.handover ||
    (resData?.message && (
      resData.message.toLowerCase().includes('support team') ||
      resData.message.toLowerCase().includes('connected your request') ||
      resData.message.toLowerCase().includes('assist you shortly') ||
      resData.message.toLowerCase().includes('human agent') ||
      resData.message.toLowerCase().includes('support ticket') ||
      resData.message.toLowerCase().includes('customer support')
    ))
  ) {
    return 'okay';
  }

  // Positive / Successful Answer indicators (recommendations, orders, RFQs)
  if (
    (Array.isArray(resData?.products) && resData.products.length > 0) ||
    (Array.isArray(resData?.orders) && resData.orders.length > 0) ||
    (Array.isArray(resData?.actions) && resData.actions.some(a => a.type === 'UPGRADE_PRO' || a.type === 'CREATE_RFQ'))
  ) {
    return 'excited';
  }

  const msg = (resData?.message || '').toLowerCase();

  // Apology / Error / Sad
  if (
    msg.includes('sorry') ||
    msg.includes('apologize') ||
    msg.includes('trouble connecting') ||
    msg.includes('could not find') ||
    msg.includes('out of stock') ||
    msg.includes('unavailable') ||
    msg.includes('regret')
  ) {
    return 'sad';
  }

  // Confused / Clarification required
  if (
    msg.includes('please clarify') ||
    msg.includes('could you specify') ||
    msg.includes('not sure') ||
    msg.includes('unclear') ||
    msg.includes('which room') ||
    msg.includes('more details') ||
    msg.includes('did you mean')
  ) {
    return 'confused';
  }

  // Gratitude / Warmth
  if (
    msg.includes('welcome') ||
    msg.includes('my pleasure') ||
    msg.includes('happy to help') ||
    msg.includes('happy to assist') ||
    msg.includes('dhanyawad') ||
    msg.includes('shukriya')
  ) {
    return 'love';
  }

  // Thinking / Calculations / Vastu / Estimates
  if (
    msg.includes('vastu') ||
    msg.includes('calculate') ||
    msg.includes('sq ft') ||
    msg.includes('analyzing') ||
    msg.includes('budget estimate') ||
    msg.includes('let me check')
  ) {
    return 'thinking';
  }

  // Surprising / Important info
  if (
    msg.includes('wow') ||
    msg.includes('surprise') ||
    msg.includes('huge discount') ||
    msg.includes('exclusive deal')
  ) {
    return 'surprised';
  }

  return 'happy';
};

/**
 * Resolve expression for any message (loaded from DB history or newly sent)
 */
const getMsgExpression = (msg) => {
  if (!msg) return 'happy';
  if (msg.metadata?.expression && msg.metadata.expression !== 'idle') {
    const raw = String(msg.metadata.expression).toLowerCase().trim();
    if (['happy', 'okay', 'excited', 'thinking', 'sad', 'confused', 'love', 'goodbye', 'surprised', 'celebrating', 'sleepy', 'assisted'].includes(raw)) {
      return raw === 'assisted' ? 'okay' : raw;
    }
  }
  return detectResponseEmotion({
    message: msg.content,
    handover: msg.metadata?.handover,
    products: msg.metadata?.products,
    orders: msg.metadata?.orders,
    actions: msg.metadata?.actions
  });
};


// Small visual cue for each store category
const categoryEmoji = (name = '') => {
  const n = String(name).toLowerCase();
  if (/light|lamp/.test(n)) return '💡';
  if (/furnit|sofa/.test(n)) return '🛋️';
  if (/floor|tile/.test(n)) return '🧱';
  if (/marble|granite|stone/.test(n)) return '🪨';
  if (/paint|wall/.test(n)) return '🎨';
  if (/kitchen/.test(n)) return '🍳';
  if (/bath|sanit/.test(n)) return '🚿';
  if (/electr|switch/.test(n)) return '🔌';
  if (/hardware|handle|lock/.test(n)) return '🔩';
  if (/ceiling/.test(n)) return '🏠';
  if (/outdoor|garden/.test(n)) return '🌿';
  return '✨';
};

const AiAssistantWidget = () => {
  const { user: customerUser } = useUser();
  const navigate = useNavigate();
  const location = useLocation();

  // Seller / delivery / admin sessions live in their own localStorage keys,
  // not in the customer UserContext, so resolve the session per portal.
  const user = useMemo(() => {
    const path = location.pathname;
    const key = path.startsWith('/seller') ? 'riddha_seller'
      : path.startsWith('/delivery') ? 'riddha_delivery'
      : path.startsWith('/admin') ? 'riddha_admin'
      : null;
    if (!key) return customerUser;
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || 'null');
      if (!parsed) return null;
      const token = parsed.token || parsed.user?.token;
      if (!token) return null;
      return { ...(parsed.user || {}), ...parsed, token };
    } catch {
      return null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, customerUser]);

  // The voice picker is a QA/admin aid, not a customer feature: show it only inside the admin
  // portal, or when someone opens the site with ?voices=1 to check/choose a voice.
  const showVoicePicker =
    location.pathname.startsWith('/admin') || new URLSearchParams(location.search).has('voices');

  const [isOpen, setIsOpen] = useState(false);

  // Lock background page scroll whenever the Ask Tejas panel is open
  useEffect(() => {
    if (!isOpen) return undefined;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, [isOpen]);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [conversationId, setConversationId] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [handoverState, setHandoverState] = useState(null);

  // Centralized Tejas expression state machine
  // baseExpression: persistent state ('happy' | 'confused' | 'sleepy' | 'goodbye')
  const [baseExpression, setBaseExpression] = useState('happy');
  // tempReaction: transient priority state ({ type, until })
  const [tempReaction, setTempReaction] = useState(null);
  
  // Subscription Modals for B2B Pro voice actions
  const [isSubscriptionModalOpen, setIsSubscriptionModalOpen] = useState(false);
  const [isB2CSubscriptionModalOpen, setIsB2CSubscriptionModalOpen] = useState(false);

  const messagesEndRef = useRef(null);

  // Compute current dashboard / role context from location path
  const getRoleContext = () => {
    const path = location.pathname;
    if (path.startsWith('/seller')) return 'seller';
    if (path.startsWith('/delivery')) return 'delivery';
    if (path.startsWith('/admin')) return 'admin';
    return 'user';
  };

  const roleContext = getRoleContext();

  const getLoginPath = () => {
    if (roleContext === 'seller') return '/seller/login';
    if (roleContext === 'delivery') return '/delivery/login';
    if (roleContext === 'admin') return '/admin/login';
    return '/login';
  };

  // Speak ref helper to avoid cyclic dependency
  const speakRef = useRef(null);

  // Temporary expression timer handler
  useEffect(() => {
    if (!tempReaction) return;
    const remaining = tempReaction.until - Date.now();
    if (remaining <= 0) {
      setTempReaction(null);
      return;
    }
    const timer = setTimeout(() => {
      setTempReaction(null);
    }, remaining);
    return () => clearTimeout(timer);
  }, [tempReaction]);

  // Message Sending Handler
  const handleSendMessage = useCallback(async (textToSend) => {
    const text = textToSend || inputText;
    if (!text || text.trim().length === 0 || isLoading) return;

    // Always clear input field when sending
    setInputText('');

    // Detect user emotion / intent
    const userIntent = detectUserIntent(text);

    // If goodbye, lock into goodbye
    if (userIntent === 'goodbye') {
      setBaseExpression('goodbye');
    } else {
      // Step 2 from specs: Switch Happy -> Surprised (hold for ~750ms) -> then Thinking
      setTempReaction({ type: 'surprised', until: Date.now() + 750 });
      if (baseExpression === 'sleepy') {
        setBaseExpression('happy');
      }
    }

    // If user is not logged in: DO NOT send HTTP request to /assistant/chat!
    // Instead show the user message and assistant login prompt directly in chat.
    if (!user) {
      const tempUserMsg = {
        role: 'user',
        content: text,
        createdAt: new Date().toISOString()
      };
      const loginPromptMsg = {
        role: 'assistant',
        content: "Please log in first to chat with me! 🔐\n\nOnce logged in, you'll get instant AI interior design advice, live GPS order tracking, bulk RFQ estimates, and personalized recommendations.",
        metadata: {
          expression: 'happy',
          actions: [
            { type: 'LOGIN', label: 'Log In / Sign Up', icon: FiLogIn }
          ]
        },
        createdAt: new Date().toISOString()
      };
      setMessages(prev => [...prev, tempUserMsg, loginPromptMsg]);
      setBaseExpression('happy');
      speakRef.current?.("Please log in first to chat with me.");
      return;
    }

    const tempUserMsg = {
      role: 'user',
      content: text,
      createdAt: new Date().toISOString()
    };
    setMessages(prev => [...prev, tempUserMsg]);
    setIsLoading(true);

    try {
      const currentRole = getRoleContext();
      const selectedVoiceObj = browserVoices.find((v) => v.voiceURI === voiceChoice);
      const isHindiSelected = Boolean(
        (selectedVoiceObj && /^hi/i.test(selectedVoiceObj.lang || '')) ||
        /hindi|hi-in/i.test(voiceChoice || '')
      );
      const payload = {
        message: text,
        conversationId,
        roleContext: currentRole,
        preferredLanguage: isHindiSelected ? 'hi' : 'en'
      };

      const res = await api.post('/assistant/chat', payload);
      if (res.data && res.data.success) {
        setConversationId(res.data.conversationId);
        
        // Detect expression from response and user intent
        const returnedExpression = detectResponseEmotion(res.data, userIntent);

        if (returnedExpression === 'goodbye') {
          setBaseExpression('goodbye');
        } else if (returnedExpression === 'excited') {
          setTempReaction({ type: 'excited', until: Date.now() + 1500 });
          setBaseExpression('happy');
        } else if (returnedExpression === 'love') {
          setTempReaction({ type: 'love', until: Date.now() + 1800 });
          setBaseExpression('happy');
        } else if (returnedExpression === 'confused') {
          setBaseExpression('confused');
        } else if (returnedExpression === 'okay') {
          setTempReaction({ type: 'okay', until: Date.now() + 1400 });
          setBaseExpression('happy');
        } else if (returnedExpression === 'surprised') {
          setTempReaction({ type: 'surprised', until: Date.now() + 1000 });
          setBaseExpression('happy');
        } else {
          setBaseExpression('happy');
        }

        const botMsg = {
          role: 'assistant',
          content: res.data.message,
          metadata: {
            expression: returnedExpression,
            products: res.data.products || [],
            orders: res.data.orders || [],
            actions: res.data.actions || [],
            handover: res.data.handover || null,
            quickReplies: res.data.quickReplies || []
          },
          createdAt: new Date().toISOString()
        };

        setMessages(prev => [...prev, botMsg]);

        // Speak response aloud if TTS is enabled
        speakRef.current?.(res.data.message);

        if (res.data.handover?.reason) {
          setHandoverState(res.data.handover);
          toast.success('Escalated to human support team.');
        }
      }
    } catch (e) {
      if (e.response?.status === 401 || e.response?.data?.requiresLogin) {
        setBaseExpression('happy');
        const loginPromptMsg = {
          role: 'assistant',
          content: "Please log in first to chat with me! 🔐 Click below to sign in.",
          metadata: {
            expression: 'happy',
            actions: [{ type: 'LOGIN', label: 'Log In Now', icon: FiLogIn }]
          },
          createdAt: new Date().toISOString()
        };
        setMessages(prev => [...prev, loginPromptMsg]);
        return;
      }

      const errMsg = e.response?.data?.error || 'Failed to send message. Please retry.';
      toast.error(errMsg);
      
      // Error/Sad state holds for 2 seconds then reverts to happy
      setTempReaction({ type: 'sad', until: Date.now() + 2000 });
      setBaseExpression('happy');
      
      const fallbackMsg = "Oh no! 🥺 I am having trouble connecting to the network right now. Please try again in a moment.";
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: fallbackMsg,
        metadata: { expression: 'sad' },
        createdAt: new Date().toISOString()
      }]);
      speakRef.current?.(fallbackMsg);
    } finally {
      setIsLoading(false);
    }
  }, [inputText, isLoading, conversationId, user, location.pathname, baseExpression]);

  // Voice command execution handler
  const handleVoiceCommand = useCallback((command, rawText) => {
    if (!user) {
      const loginPromptMsg = {
        role: 'assistant',
        content: "Please log in first to use voice commands and chat with Tejas! 🎙️🔐",
        metadata: {
          expression: 'happy',
          actions: [
            { type: 'LOGIN', label: 'Log In / Sign Up', icon: FiLogIn }
          ]
        },
        createdAt: new Date().toISOString()
      };
      setMessages(prev => [...prev, loginPromptMsg]);
      setBaseExpression('happy');
      return;
    }

    switch (command.type) {
      case 'UPGRADE_PRO':
        setTempReaction({ type: 'excited', until: Date.now() + 1800 });
        setBaseExpression('happy');
        toast.success('Voice Command: B2B Upgrade to Pro', { icon: '👑' });
        if (user?.userType === 'enterpriser' || user?.userType === 'enterprise') {
          setIsSubscriptionModalOpen(true);
        } else {
          setIsB2CSubscriptionModalOpen(true);
        }
        break;

      case 'TRACK_ORDER': {
        setTempReaction({ type: 'excited', until: Date.now() + 1800 });
        setBaseExpression('happy');
        toast.success('Voice Command: Live GPS Tracking', { icon: '🚚' });
        const trackFallback = location.pathname.startsWith('/seller')
          ? '/seller/orders/track'
          : location.pathname.startsWith('/admin')
            ? '/admin/orders/tracking'
            : location.pathname.startsWith('/delivery')
              ? '/delivery/orders'
              : '/orders/track';
        navigate(location.pathname.startsWith('/seller') ? '/seller/orders/track' : (command.path || trackFallback));
        setIsOpen(false);
        break;
      }

      case 'CREATE_RFQ':
        setTempReaction({ type: 'excited', until: Date.now() + 1800 });
        setBaseExpression('happy');
        toast.success('Voice Command: Create RFQ', { icon: '📋' });
        navigate(command.path || '/rfq/new');
        setIsOpen(false);
        break;

      case 'NAVIGATE':
        if (command.path) {
          setTempReaction({ type: 'okay', until: Date.now() + 1400 });
          setBaseExpression('happy');
          toast.success(`Voice Command: ${command.label}`, { icon: '🧭' });
          navigate(command.path);
          setIsOpen(false);
        }
        break;

      default:
        // Populate spoken text into input box so user can review and edit before sending
        setInputText(rawText);
    }
  }, [user, navigate]);

  // Speech-to-text transcript handlers: populate input text for editing
  const onTranscriptChangeHandler = useCallback((text) => {
    setInputText(text);
  }, []);

  const onFinalTranscriptHandler = useCallback((finalText) => {
    if (finalText && finalText.trim()) {
      setInputText(finalText.trim());
    }
  }, []);

  // Voice recognition hook
  const {
    isListening,
    isSpeaking,
    isSupported,
    isTtsEnabled,
    setIsTtsEnabled,
    interimTranscript,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
    browserVoices,
    voiceChoice,
    setVoiceChoice,
    voiceInfo,
    ttsConfig
  } = useVoiceRecognition({
    onTranscriptChange: onTranscriptChangeHandler,
    onFinalTranscript: onFinalTranscriptHandler,
    onVoiceCommand: handleVoiceCommand
  });

  useEffect(() => {
    speakRef.current = speak;
  }, [speak]);

  // Inactivity tracking (2.5 minutes of idle time -> sleepy)
  useEffect(() => {
    if (!isOpen || isLoading || isSpeaking || baseExpression === 'goodbye') return;

    let inactivityTimer;

    const resetInactivity = () => {
      if (baseExpression === 'sleepy') {
        setBaseExpression('happy');
      }
      clearTimeout(inactivityTimer);
      inactivityTimer = setTimeout(() => {
        setBaseExpression('sleepy');
      }, 150000); // 2.5 minutes
    };

    resetInactivity();

    window.addEventListener('mousemove', resetInactivity);
    window.addEventListener('keydown', resetInactivity);
    window.addEventListener('click', resetInactivity);

    return () => {
      clearTimeout(inactivityTimer);
      window.removeEventListener('mousemove', resetInactivity);
      window.removeEventListener('keydown', resetInactivity);
      window.removeEventListener('click', resetInactivity);
    };
  }, [isOpen, isLoading, isSpeaking, baseExpression]);

  // Priority-based resolved expression:
  // ERROR/SAD (10) > GOODBYE (9) > TALKING (8) > THINKING (7) > EXCITED/LOVE/SURPRISED (6) > CONFUSED (5) > OKAY (4) > HAPPY (3) > SLEEPY (2)
  const resolvedExpression = useMemo(() => {
    // 1. Sad / Error reaction (Priority 10)
    if (tempReaction?.type === 'sad') return 'sad';

    // 2. Goodbye persistent session end (Priority 9)
    if (baseExpression === 'goodbye') return 'goodbye';

    // 3. Talking while audio/TTS is playing (Priority 8)
    if (isSpeaking) return 'talking';

    // 4. Thinking while API is fetching response (Priority 7)
    if (isLoading) {
      // Allow the 600-900ms 'surprised' intake animation before showing thinking
      if (tempReaction?.type === 'surprised') return 'surprised';
      return 'thinking';
    }

    // 5. Listening to voice command
    if (isListening) return 'listening';

    // 6. Temporary reaction if active (excited, love, surprised, okay) (Priority 6)
    if (tempReaction) return tempReaction.type;

    // 7. Base persistent expression (confused, okay, happy, sleepy)
    return baseExpression || 'happy';
  }, [tempReaction, baseExpression, isSpeaking, isLoading, isListening]);

  // Reset conversation selection if role context changes
  useEffect(() => {
    setConversationId(null);
    setMessages([]);
    setHandoverState(null);
    if (isOpen && user) {
      loadConversation();
    }
  }, [location.pathname, user]);

  // Reset conversation handler for starting fresh chat
  const handleResetConversation = () => {
    setConversationId(null);
    setMessages([]);
    setHandoverState(null);
    setInputText('');
    setBaseExpression('happy');
    setTempReaction(null);
    toast.success('Started a fresh conversation with Tejas.', { icon: '✨' });
  };

  // Load conversation thread when opening chat
  useEffect(() => {
    if (isOpen) {
      if (baseExpression === 'goodbye' || baseExpression === 'sleepy') {
        setBaseExpression('happy');
      }
      setTempReaction(null);
      if (user) {
        loadConversation();
      }
    } else {
      stopListening();
      stopSpeaking();
    }
  }, [isOpen, user]);

  // Scroll to bottom on new message
  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const loadConversation = async () => {
    if (!user) return;
    try {
      const currentRole = getRoleContext();
      const params = { roleContext: currentRole };
      
      const res = await api.get('/assistant/conversations', { params });
      if (res.data && res.data.success && res.data.conversations.length > 0) {
        const latestId = res.data.conversations[0].conversationId;
        setConversationId(latestId);
        
        const detailRes = await api.get(`/assistant/conversations/${latestId}`, { params });
        if (detailRes.data && detailRes.data.success && detailRes.data.conversation) {
          const loadedConversation = detailRes.data.conversation;
          const rawMsgs = loadedConversation.messages || [];
          const hydratedMsgs = rawMsgs.map(m => {
            if (m.role === 'assistant' && (!m.metadata?.expression || m.metadata.expression === 'idle')) {
              return {
                ...m,
                metadata: {
                  ...(m.metadata || {}),
                  expression: getMsgExpression(m)
                }
              };
            }
            return m;
          });
          setMessages(hydratedMsgs);
          if (loadedConversation.status === 'handover') {
            setHandoverState({ status: 'pending' });
          } else {
            setHandoverState(null);
          }
        }
      }
    } catch (e) {
      console.warn('Failed to load conversation history:', e.message);
    }
  };

  // Quick Action click handler
  const handleActionClick = (action) => {
    switch (action.type) {
      case 'UPGRADE_PRO':
        setExpression('celebrating');
        if (user?.userType === 'enterpriser' || user?.userType === 'enterprise') {
          setIsSubscriptionModalOpen(true);
        } else {
          setIsB2CSubscriptionModalOpen(true);
        }
        break;

      case 'VIEW_PRODUCT':
        if (action.payload?.productId) {
          setIsOpen(false);
          navigate(`/product/${action.payload.productId}`);
        }
        break;

      case 'TRACK_ORDER': {
        setIsOpen(false);
        const orderId = action.payload?.orderId;
        if (location.pathname.startsWith('/seller')) {
          navigate(orderId ? `/seller/orders/${orderId}` : '/seller/orders/track');
        } else if (location.pathname.startsWith('/admin')) {
          navigate(orderId ? `/admin/orders/view/${orderId}` : '/admin/orders/tracking');
        } else if (location.pathname.startsWith('/delivery')) {
          navigate('/delivery/orders');
        } else if (orderId) {
          navigate(`/track-order/${orderId}`);
        } else {
          navigate('/orders/track');
        }
        break;
      }

      case 'VIEW_MY_ORDERS':
        setIsOpen(false);
        if (location.pathname.startsWith('/seller')) {
          navigate('/seller/orders');
        } else if (location.pathname.startsWith('/admin')) {
          navigate('/admin/orders/all');
        } else if (location.pathname.startsWith('/delivery')) {
          navigate('/delivery/orders');
        } else {
          navigate('/orders');
        }
        break;

      case 'CONTACT_SUPPORT':
        handleSendMessage('Connect me to support');
        break;

      case 'LOGIN':
        setIsOpen(false);
        navigate(getLoginPath(), { state: { redirect: location.pathname } });
        break;

      case 'NAVIGATE':
        if (action.payload?.path) {
          let targetPath = action.payload.path;
          if (targetPath.includes('quiz') || targetPath.includes('persona')) {
            targetPath = '/designer-quiz';
          } else if (targetPath.includes('visualizer')) {
            targetPath = '/ai-room-visualizer';
          } else if (targetPath.includes('estimator') || targetPath.includes('cost')) {
            targetPath = '/cost-estimator';
          } else if (targetPath.includes('boq')) {
            targetPath = '/boq-generator';
          }
          setIsOpen(false);
          navigate(targetPath);
        }
        break;

      // Seller Actions
      case 'VIEW_SELLER_ORDERS':
        setIsOpen(false);
        navigate('/seller/orders');
        break;
      case 'VIEW_SELLER_STOCK':
        setIsOpen(false);
        navigate('/seller/stock-management');
        break;
      case 'VIEW_SELLER_PRODUCTS':
        setIsOpen(false);
        navigate('/seller/my-products');
        break;
      case 'VIEW_SELLER_WALLET':
        setIsOpen(false);
        navigate('/seller/wallet');
        break;

      // Delivery Actions
      case 'VIEW_DELIVERY_TASKS':
        setIsOpen(false);
        navigate('/delivery/dashboard');
        break;
      case 'VIEW_DELIVERY_HISTORY':
        setIsOpen(false);
        navigate('/delivery/history');
        break;

      // Admin Actions
      case 'VIEW_ADMIN_ORDERS':
        setIsOpen(false);
        navigate('/admin/orders/all');
        break;
      case 'VIEW_ADMIN_PENDING_SELLERS':
        setIsOpen(false);
        navigate('/admin/sellers/pending');
        break;
      case 'VIEW_ADMIN_SELLERS':
        setIsOpen(false);
        navigate('/admin/sellers/active');
        break;
      case 'VIEW_ADMIN_DELIVERY':
        setIsOpen(false);
        navigate('/admin/delivery/pending');
        break;
      case 'VIEW_ADMIN_TRACKING':
        setIsOpen(false);
        navigate('/admin/orders/tracking');
        break;
      case 'VIEW_ADMIN_INVENTORY':
        setIsOpen(false);
        navigate('/admin/stock-management');
        break;
      case 'VIEW_ADMIN_RETURNS':
        setIsOpen(false);
        navigate('/admin/returns');
        break;
      case 'VIEW_ADMIN_HANDOVERS':
        setIsOpen(false);
        navigate('/admin/support-tickets');
        break;
      case 'VIEW_TEJAS_HISTORY':
        setIsOpen(false);
        navigate('/admin/tejas-chats');
        break;

      default:
        console.warn('Unknown action:', action.type);
    }
  };

  const getQuickActions = () => {
    if (handoverState) return [];

    const lastMsg = messages.length > 0 ? messages[messages.length - 1] : null;
    if (lastMsg && lastMsg.role === 'assistant' && lastMsg.metadata?.actions?.length > 0) {
      return lastMsg.metadata.actions;
    }

    if (roleContext === 'seller') {
      return [
        { type: 'PROMPT', label: 'Low Stock Alert', icon: FiAlertCircle, isPrompt: true, text: 'Show my low stock products' },
        { type: 'PROMPT', label: 'My Orders', icon: FiShoppingBag, isPrompt: true, text: 'Show orders for my store' },
        { type: 'PROMPT', label: 'Store Revenue', icon: FiDollarSign, isPrompt: true, text: 'Give me my seller summary and revenue' },
        { type: 'VIEW_SELLER_PRODUCTS', label: 'Catalog Items', icon: FiBox }
      ];
    }

    if (roleContext === 'delivery') {
      return [
        { type: 'PROMPT', label: 'Assigned Deliveries', icon: FiTruck, isPrompt: true, text: 'Show my assigned deliveries' },
        { type: 'PROMPT', label: 'COD Summary', icon: FiDollarSign, isPrompt: true, text: 'Summary of COD collection today' },
        { type: 'VIEW_DELIVERY_HISTORY', label: 'Delivery History', icon: FiList }
      ];
    }

    if (roleContext === 'admin') {
      return [
        { type: 'PROMPT', label: 'Platform Pulse', icon: FiZap, isPrompt: true, text: 'Give me today\'s platform pulse, revenue, orders and pending approvals' },
        { type: 'PROMPT', label: 'Pending Sellers', icon: FiCheckSquare, isPrompt: true, text: 'List sellers waiting for approval' },
        { type: 'PROMPT', label: 'Pending Delivery', icon: FiTruck, isPrompt: true, text: 'Show delivery partners waiting for verification' },
        { type: 'PROMPT', label: 'Recent Orders', icon: FiShoppingBag, isPrompt: true, text: 'Show recent platform orders and their status' },
        { type: 'PROMPT', label: 'Low Stock & Returns', icon: FiAlertCircle, isPrompt: true, text: 'Check low stock products and pending return requests' },
        { type: 'VIEW_ADMIN_TRACKING', label: 'Live Tracking', icon: FiCompass }
      ];
    }

    // Default Customer / B2B mode
    return [
      { type: 'UPGRADE_PRO', label: 'B2B Upgrade to Pro', icon: LuCrown },
      { type: 'TRACK_ORDER', label: 'Live GPS Tracking', icon: FiTruck },
      { type: 'NAVIGATE', label: 'Create Bulk RFQ', icon: FiFileText, payload: { path: '/rfq/new' } },
      { type: 'SUGGEST_DESIGN', label: 'Design Persona Quiz', icon: FiCompass, isPrompt: true, text: 'Take AI design quiz' },
      { type: 'CONTACT_SUPPORT', label: 'Contact Support', icon: FiHelpCircle }
    ];
  };

  const handleQuickAction = (act) => {
    if (!user && act.type !== 'LOGIN') {
      const loginPromptMsg = {
        role: 'assistant',
        content: `Please log in first to use "${act.label}" and chat with Tejas! 🔐`,
        metadata: {
          expression: 'happy',
          actions: [
            { type: 'LOGIN', label: 'Log In / Sign Up', icon: FiLogIn }
          ]
        },
        createdAt: new Date().toISOString()
      };
      setMessages(prev => [...prev, loginPromptMsg]);
      setExpression('happy');
      return;
    }
    if (act.isPrompt) {
      const text = act.text || act.label;
      handleSendMessage(text);
    } else {
      handleActionClick(act);
    }
  };

  const getHeaderInfo = () => {
    if (roleContext === 'seller') {
      return {
        title: 'Tejas',
        subtitle: 'Seller Business Advisor',
        badge: 'SELLER ASSISTANT',
        greeting: `Namaste ${user?.shopName || 'Seller'} ji! 🙏`,
        intro: 'Ask me about your store inventory, low stock warnings, seller orders, or revenue details.'
      };
    }
    if (roleContext === 'delivery') {
      return {
        title: 'Tejas',
        subtitle: 'Logistics & Delivery Advisor',
        badge: 'DELIVERY ASSISTANT',
        greeting: `Namaste ${user?.fullName || 'Partner'} ji! 🚚`,
        intro: 'Ask me about your assigned packages, pickup/drop addresses, or COD collection summaries.'
      };
    }
    if (roleContext === 'admin') {
      return {
        title: 'Tejas',
        subtitle: 'Platform Operations Executive',
        badge: 'ADMIN ASSISTANT',
        greeting: `Namaste ${user?.fullName || 'Admin'} ji! 👑`,
        intro: 'Ask me about today\'s revenue & orders, lookup any order by ID/name, pending seller or delivery approvals, low stock, returns, or support handovers.'
      };
    }
    return {
      title: 'Ask Tejas',
      subtitle: 'Interior & Voice Consultant',
      badge: 'AI VOICE CONSULTANT',
      greeting: 'Namaste! I am Tejas. 🙏',
      intro: 'Speak or type any command! Try saying "B2B Upgrade to Pro", "Mera order track karo", or ask for interior design & Vastu advice!'
    };
  };

  const headerInfo = getHeaderInfo();
  const userPath = location.pathname.toLowerCase();
  const hasTallStickyFooter = ['/cart', '/checkout', '/payment'].some(r => userPath.includes(r));

  return (
    <>
      <div className={`fixed right-3 sm:right-6 z-[99999] print:hidden ${
        roleContext === 'user'
          ? (hasTallStickyFooter
              ? 'bottom-[calc(170px+env(safe-area-inset-bottom,0px))] md:bottom-24'
              : 'bottom-[calc(140px+env(safe-area-inset-bottom,0px))] md:bottom-24')
          : 'bottom-6 md:bottom-6'
      }`}>
        
        {/* ── Animated Mascot Trigger Button ── */}
        <motion.div
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.92 }}
          className="relative"
        >
          <button
            onClick={() => setIsOpen(!isOpen)}
            aria-label="Ask Tejas"
            className={`w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 rounded-full flex items-center justify-center shadow-2xl transition-all focus:outline-none overflow-hidden ${
              isOpen ? 'bg-[#189D91] text-white ring-4 ring-[#189D91]/20' : 'bg-white p-1 hover:shadow-[0_20px_35px_rgba(24,157,145,0.25)] border-2 border-teal-100'
            }`}
          >
            <AnimatePresence mode="wait">
              {isOpen ? (
                <motion.div key="close" initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }}>
                  <FiX size={26} />
                </motion.div>
              ) : (
                <motion.img
                  key="tejas-original-logo"
                  src="/ask tejas final icon.png"
                  alt="Ask Tejas"
                  initial={{ scale: 0.85, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.85, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="w-full h-full object-contain rounded-full select-none"
                />
              )}
            </AnimatePresence>
          </button>

          {/* Quick Voice Wave Hint when closed */}
          {!isOpen && (
            <span className="absolute -top-1 -right-1 flex h-4 w-4">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#189D91] opacity-75"></span>
              <span className="relative inline-flex rounded-full h-4 w-4 bg-[#189D91] border-2 border-white text-[7px] text-white font-black items-center justify-center">🎤</span>
            </span>
          )}
        </motion.div>

        {/* ── Expandable Interactive Chat & Voice Drawer ── */}
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, y: 30, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 30, scale: 0.95 }}
              transition={{ type: 'spring', damping: 25, stiffness: 350 }}
              className={`absolute bottom-[60px] sm:bottom-[72px] md:bottom-[78px] right-0 w-[350px] sm:w-[400px] max-w-[calc(100vw-1.5rem)] h-[520px] ${roleContext === 'user' ? 'max-h-[calc(100dvh-230px)] sm:max-h-[calc(100dvh-220px)] md:max-h-[calc(100dvh-200px)]' : 'max-h-[calc(100dvh-120px)]'} bg-white rounded-3xl shadow-2xl border border-gray-100 flex flex-col overflow-hidden`}
            >
              {/* Header with Avatar & Audio Controls */}
              <div className="bg-gradient-to-r from-[#0E544D] via-[#189D91] to-[#127F75] text-white px-4 py-3.5 flex items-center justify-between border-b border-white/10 shadow-md">
                <div className="flex items-center gap-3">
                  <TejasAvatar expression={resolvedExpression} size={42} showReactionBadge={true} />
                  <div>
                    <h3 className="font-black text-sm tracking-tight leading-none text-white">{headerInfo.title}</h3>
                    <div className="flex items-center gap-1.5 mt-1">
                      <span className={`w-2 h-2 rounded-full ${isListening ? 'bg-amber-400 animate-ping' : 'bg-[#4ADE80]'}`}></span>
                      <span className="text-[9.5px] font-bold uppercase tracking-wider text-teal-100">
                        {isListening ? 'Voice Listening...' : headerInfo.subtitle}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {/* Start Fresh Conversation */}
                  <button
                    onClick={handleResetConversation}
                    title="Start New Chat"
                    className="p-1.5 text-white/70 hover:text-white hover:bg-white/10 rounded-full transition-all"
                  >
                    <FiRotateCcw size={15} />
                  </button>

                  {/* TTS Voice Audio Toggle */}
                  <button
                    type="button"
                    onClick={() => {
                      const next = !isTtsEnabled;
                      setIsTtsEnabled(next);
                      if (!next) stopSpeaking();
                    }}
                    title={isTtsEnabled ? 'Voice Audio Enabled' : 'Voice Audio Muted'}
                    className={`p-1.5 rounded-full transition-all cursor-pointer ${
                      isTtsEnabled ? 'bg-white/20 text-amber-300' : 'text-white/50 hover:bg-white/10'
                    }`}
                  >
                    {isTtsEnabled ? <FiVolume2 size={16} /> : <FiVolumeX size={16} />}
                  </button>

                  {/* Voice picker (QA/admin aid): hidden for normal customers, see showVoicePicker */}
                  {showVoicePicker && (
                  <select
                    value={voiceChoice}
                    onChange={(e) => { setVoiceChoice(e.target.value); setTimeout(() => speakRef.current?.('Namaste ji! Main Tejas hoon.'), 50); }}
                    title={voiceInfo ? 'Speaking with: ' + voiceInfo : 'Choose the voice Tejas speaks with'}
                    className="max-w-[112px] text-[10px] font-bold bg-white/15 text-white border border-white/20 rounded-lg px-1.5 py-1 outline-none cursor-pointer [&>option]:text-slate-800 [&>optgroup]:text-slate-800"
                  >
                    <option value="auto">Voice: Auto</option>
                    {ttsConfig.openai && <option value="server">Server voice</option>}
                    <optgroup label="Indian voices on this device">
                      {browserVoices.filter(v => /en-in|hi-in/i.test(v.lang || '')).map(v => (
                        <option key={v.voiceURI} value={v.voiceURI}>{v.name.replace(/Microsoft |Google /, '')}</option>
                      ))}
                    </optgroup>
                    <optgroup label="Other English voices">
                      {browserVoices.filter(v => /^en/i.test(v.lang || '') && !/en-in/i.test(v.lang || '')).slice(0, 12).map(v => (
                        <option key={v.voiceURI} value={v.voiceURI}>{v.name.replace(/Microsoft |Google /, '')}</option>
                      ))}
                    </optgroup>
                  </select>
                  )}

                  {/* Close button */}
                  <button
                    onClick={() => setIsOpen(false)}
                    className="p-1.5 text-white/70 hover:text-white hover:bg-white/10 rounded-full transition-all"
                  >
                    <FiX size={18} />
                  </button>
                </div>
              </div>

              {/* Messages Area */}
              <div className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden break-words p-4 space-y-4 bg-gray-50/50 no-scrollbar">
                
                {/* Unauthenticated / Guest Welcome & Login Card */}
                {messages.length === 0 && !user && (
                  <div className="text-center py-6 px-4 space-y-4 bg-gradient-to-b from-white to-teal-50/40 rounded-3xl border border-teal-100 shadow-sm">
                    <div className="flex justify-center">
                      <div className="p-2.5 bg-teal-50/80 rounded-full border border-teal-100 shadow-inner">
                        <TejasAvatar expression="happy" size={54} />
                      </div>
                    </div>
                    <div>
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-50 border border-amber-200/60 rounded-full text-[10px] font-black text-amber-800 uppercase tracking-wider mb-2">
                        <FiLogIn size={11} className="text-amber-600" /> Login Required
                      </div>
                      <h4 className="font-black text-slate-800 text-sm tracking-tight">{headerInfo.greeting}</h4>
                      <p className="text-xs text-gray-600 font-medium leading-relaxed mt-1.5">
                        Please log in first to chat with me! Unlock personalized interior styling, live GPS order tracking, and voice assistance.
                      </p>
                    </div>

                    {/* Primary Login Button */}
                    <button
                      type="button"
                      onClick={() => {
                        setIsOpen(false);
                        navigate(getLoginPath(), { state: { redirect: location.pathname } });
                      }}
                      className="w-full py-2.5 px-4 bg-gradient-to-r from-[#189D91] to-[#127F75] hover:from-[#14847a] hover:to-[#0e635b] text-white font-black text-xs rounded-xl flex items-center justify-center gap-2 shadow-md hover:shadow-lg transition-all active:scale-95"
                    >
                      <FiLogIn size={14} />
                      Log In to Start Chat
                    </button>

                    {/* Sign Up Link */}
                    <p className="text-[11px] text-gray-500 font-medium">
                      New to Riddha Mart?{' '}
                      <Link
                        to="/signup"
                        onClick={() => setIsOpen(false)}
                        className="font-bold text-[#189D91] hover:underline"
                      >
                        Create an account
                      </Link>
                    </p>

                    {/* Feature Highlights */}
                    <div className="pt-3 border-t border-gray-100 text-left space-y-2">
                      <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">What you can do with Tejas:</p>
                      <div className="grid grid-cols-2 gap-1.5">
                        <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-700 bg-white p-2 rounded-xl border border-gray-100 shadow-2xs">
                          <span>🎨</span> Room Styling
                        </div>
                        <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-700 bg-white p-2 rounded-xl border border-gray-100 shadow-2xs">
                          <span>🚚</span> GPS Tracking
                        </div>
                        <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-700 bg-white p-2 rounded-xl border border-gray-100 shadow-2xs">
                          <span>🎙️</span> Voice Commands
                        </div>
                        <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-700 bg-white p-2 rounded-xl border border-gray-100 shadow-2xs">
                          <span>📋</span> Instant RFQ
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Authenticated Welcome Card */}
                {messages.length === 0 && user && (
                  <div className="text-center py-5 px-3 space-y-3 bg-white rounded-2xl border border-teal-100/60 shadow-sm">
                    <div className="flex justify-center">
                      <TejasAvatar expression={resolvedExpression} size={54} />
                    </div>
                    <div>
                      <h4 className="font-black text-slate-800 text-sm">{headerInfo.greeting}</h4>
                      <p className="text-xs text-gray-500 font-medium leading-relaxed mt-1">
                        {headerInfo.intro}
                      </p>
                    </div>

                    {/* Quick Voice Command Tips */}
                    <div className="pt-2 border-t border-gray-100 text-left space-y-1.5">
                      <p className="text-[10px] font-black text-[#189D91] uppercase tracking-wider">🎙️ Try Voice Commands:</p>
                      <div className="flex flex-wrap gap-1.5">
                        {['"B2B Upgrade to Pro"', '"Mera order track karo"', '"Create RFQ"', '"Vastu tips for home"'].map((tip, idx) => (
                          <button
                            key={idx}
                            onClick={() => handleSendMessage(tip.replace(/"/g, ''))}
                            className="text-[10px] bg-teal-50 hover:bg-teal-100 text-[#189D91] px-2.5 py-1 rounded-lg font-bold transition-colors"
                          >
                            {tip}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Message Stream */}
                {messages
                  .filter((msg) => msg && msg.role !== 'system' && !/^(Tool Request:|Tool Output:|SYSTEM INSTRUCTION:)/i.test(String(msg.content || '').trim()))
                  .map((msg, index, visibleList) => {
                  const isAssistant = msg.role === 'assistant';
                  const msgExpression = isAssistant ? getMsgExpression(msg) : null;
                  const isLatestAssistant = isAssistant && index === visibleList.length - 1;

                  return (
                    <div key={index} className={`flex flex-col ${!isAssistant ? 'items-end' : 'items-start'} space-y-1.5 w-full`}>
                      
                      {isAssistant ? (
                        <div className="flex items-start gap-2.5 max-w-[95%]">
                          {/* Visible Mascot Expression Avatar */}
                          <div className="shrink-0 mt-0.5">
                            <TejasAvatar
                              expression={msgExpression}
                              size={44}
                              showReactionBadge={false}
                            />
                          </div>

                          <div className="flex-1 min-w-0 space-y-1.5">
                            {/* Tejas Name Only (No expression badges) */}
                            <div className="flex items-center gap-1.5 ml-0.5">
                              <span className="text-[10px] font-black uppercase tracking-wider text-slate-700">Tejas</span>
                            </div>

                            {/* Message Text Bubble */}
                            <div className={`px-4 py-3 rounded-2xl rounded-tl-sm text-[13px] font-medium leading-relaxed shadow-sm ${
                              msg.content?.toLowerCase().includes('oh no') || msgExpression === 'sad'
                                ? 'bg-amber-50/90 text-slate-800 border border-amber-200'
                                : 'bg-gradient-to-br from-white to-teal-50/40 text-slate-800 border border-teal-100/70'
                            }`}>
                              <p className="whitespace-pre-line">{msg.content}</p>
                              
                              <div className="flex items-center justify-end pt-1 -mb-1">
                                <button
                                  onClick={() => speakRef.current?.(msg.content)}
                                  title="Listen with Tejas's Indian Voice"
                                  className="text-gray-400 hover:text-[#189D91] transition-colors p-0.5 rounded flex items-center gap-1 text-[10px]"
                                >
                                  <FiVolume2 size={12} />
                                  <span className="text-[9px] font-semibold">Listen</span>
                                </button>
                              </div>
                            </div>

                            {/* Direct Action Chips */}
                            {msg.metadata?.actions?.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 pt-0.5">
                                {msg.metadata.actions.map((act, aIdx) => (
                                  <button
                                    key={aIdx}
                                    onClick={() => handleActionClick(act)}
                                    className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 shadow-sm transition-all active:scale-95 ${
                                      act.type === 'UPGRADE_PRO'
                                        ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 hover:from-amber-300'
                                        : 'bg-[#189D91] text-white hover:bg-[#14847a]'
                                    }`}
                                  >
                                    {act.type === 'UPGRADE_PRO' && <LuCrown size={12} />}
                                    {act.label}
                                    <FiArrowUpRight size={11} />
                                  </button>
                                ))}
                              </div>
                            )}

                            {/* Recommendations, grouped by category */}
                            {msg.metadata?.products?.length > 0 && (
                              <div className="w-full pt-1 space-y-3">
                                {Object.entries(
                                  msg.metadata.products.reduce((acc, p) => {
                                    const key = p.category || 'Picks for you';
                                    (acc[key] = acc[key] || []).push(p);
                                    return acc;
                                  }, {})
                                ).map(([category, items]) => (
                                  <div key={category} className="space-y-2">
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-sm leading-none">{categoryEmoji(category)}</span>
                                      <span className="text-[10px] font-black uppercase tracking-wider text-[#189D91]">{category}</span>
                                      <span className="flex-1 h-px bg-gradient-to-r from-[#189D91]/25 to-transparent" />
                                    </div>
                                    <div className="grid grid-cols-2 gap-2.5">
                                      {items.map((p, idx) => (
                                        <div key={idx} className="group bg-white border border-gray-100 rounded-2xl overflow-hidden flex flex-col shadow-sm hover:shadow-md hover:border-[#189D91]/30 transition-all">
                                          <div className="aspect-[4/3] w-full bg-gray-50 overflow-hidden relative">
                                            {p.imageUrl ? (
                                              <img src={p.imageUrl} alt={p.name} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                                            ) : (
                                              <div className="w-full h-full flex items-center justify-center bg-[#189D91]/5 text-2xl">{categoryEmoji(category)}</div>
                                            )}
                                            <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-white/90 backdrop-blur text-[8px] font-black uppercase tracking-wide text-slate-700 shadow-sm">{category}</span>
                                          </div>
                                          <div className="p-2.5 flex-1 flex flex-col gap-1.5">
                                            <h5 className="font-bold text-[11px] text-slate-800 line-clamp-2 leading-snug min-h-[2rem]">{p.name}</h5>
                                            <p className="text-[13px] font-black text-slate-900 leading-none">₹{Number(p.price).toLocaleString('en-IN')}</p>
                                            {p.reason && <p className="text-[10px] text-slate-500 leading-snug line-clamp-2">{p.reason}</p>}
                                            {p.benefit && (
                                              <p className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-lg px-2 py-1 leading-snug line-clamp-3">✨ {p.benefit}</p>
                                            )}
                                            <button
                                              onClick={() => handleActionClick({ type: 'VIEW_PRODUCT', payload: { productId: p.productId } })}
                                              className="mt-auto w-full py-1.5 bg-[#189D91] hover:bg-[#14847a] text-white rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all leading-none flex items-center justify-center gap-1"
                                            >
                                              View item <FiArrowUpRight size={11} />
                                            </button>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}

                            {/* Tap-to-answer suggestions (only on the newest reply) */}
                            {isLatestAssistant && msg.metadata?.quickReplies?.length > 0 && !isLoading && (
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {msg.metadata.quickReplies.map((q, qIdx) => (
                                  <button
                                    key={qIdx}
                                    onClick={() => handleSendMessage(q)}
                                    className="px-3 py-1.5 rounded-full bg-white border border-[#189D91]/40 text-[#189D91] hover:bg-[#189D91] hover:text-white text-[11px] font-bold shadow-sm transition-all active:scale-95"
                                  >
                                    {q}
                                  </button>
                                ))}
                              </div>
                            )}

                            {/* Orders */}
                            {msg.metadata?.orders?.length > 0 && (
                              <div className="w-full pt-0.5">
                                {msg.metadata.orders.map((o, idx) => (
                                  <div key={idx} className="bg-white border border-gray-100 rounded-2xl p-3 shadow-sm space-y-2">
                                    <div className="flex justify-between items-center pb-2 border-b border-gray-50">
                                      <div>
                                        <p className="text-[9px] font-bold text-gray-400 uppercase leading-none">Order Ref</p>
                                        <p className="text-[11px] font-black text-slate-800 mt-1">#{o.orderId.substring(o.orderId.length - 8).toUpperCase()}</p>
                                      </div>
                                      <span className="text-[9px] font-bold uppercase bg-[#189D91]/10 text-[#189D91] px-2 py-1 rounded-full border border-[#189D91]/15">
                                        {o.status}
                                      </span>
                                    </div>
                                    <button
                                      onClick={() => handleActionClick({ type: 'TRACK_ORDER', payload: { orderId: o.orderId } })}
                                      className="w-full py-2 bg-teal-50 hover:bg-teal-100 text-[#189D91] font-bold rounded-xl text-[10px] flex items-center justify-center gap-1.5 transition-all"
                                    >
                                      <FiTruck size={12} /> Live GPS Tracking
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}

                            {/* Handover Card */}
                            {msg.metadata?.handover?.reason && (
                              <div className="w-full pt-1">
                                <div className="bg-[#FF6B35]/5 border border-[#FF6B35]/15 rounded-2xl p-3 flex items-start gap-2.5 shadow-sm">
                                  <FiAlertCircle className="text-[#FF6B35] shrink-0 mt-0.5" size={16} />
                                  <div>
                                    <h5 className="text-[11px] font-black text-slate-800 leading-none">Support Ticket Generated</h5>
                                    <p className="text-[10px] text-gray-500 mt-1 leading-normal">
                                      {msg.metadata.handover.reason}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            )}

                          </div>
                        </div>
                      ) : (
                        /* User Bubble */
                        <div className="max-w-[85%] px-4 py-2.5 bg-[#189D91] text-white rounded-2xl rounded-tr-none text-xs font-medium leading-relaxed shadow-sm">
                          <p className="whitespace-pre-line">{msg.content}</p>
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Live Speech Recognition Wave Banner */}
                {isListening && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-3 bg-gradient-to-r from-teal-50 to-emerald-50 border border-teal-200 rounded-2xl flex items-center gap-3 shadow-sm"
                  >
                    <div className="flex items-center gap-1">
                      <span className="w-1.5 h-5 bg-[#189D91] rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                      <span className="w-1.5 h-7 bg-[#189D91] rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                      <span className="w-1.5 h-4 bg-[#189D91] rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                      <span className="w-1.5 h-6 bg-[#189D91] rounded-full animate-bounce" style={{ animationDelay: '450ms' }} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] font-black text-[#189D91] uppercase tracking-wider">Listening to you...</p>
                      <p className="text-xs font-bold text-slate-800 truncate">
                        {interimTranscript || 'Speak your command now...'}
                      </p>
                    </div>
                    <button
                      onClick={stopListening}
                      className="px-2.5 py-1 bg-[#189D91] text-white text-[10px] font-black rounded-lg uppercase"
                    >
                      Done
                    </button>
                  </motion.div>
                )}

                {/* Thinking State - Prominent Thinking Face (NOT inside a circle so user sees it clearly) */}
                {isLoading && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-start gap-3 pl-1 max-w-[95%]"
                  >
                    {/* Clear Thinking Mascot Display - NOT a circle, large and prominent */}
                    <div className="shrink-0 relative">
                      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-teal-50/90 via-white to-slate-50 border border-teal-200/80 shadow-md p-1.5 flex items-center justify-center relative overflow-hidden">
                        {/* Soft breathing pulse glow */}
                        <motion.div
                          animate={{ opacity: [0.25, 0.65, 0.25], scale: [0.96, 1.04, 0.96] }}
                          transition={{ repeat: Infinity, duration: 2.2, ease: 'easeInOut' }}
                          className="absolute inset-0 bg-gradient-to-tr from-[#189D91]/15 to-teal-300/10 rounded-2xl pointer-events-none"
                        />
                        <motion.img
                          src="/tejas-expressions/tejas-thinking.webp"
                          alt="Tejas Thinking"
                          animate={{ y: [0, -2, 0] }}
                          transition={{ repeat: Infinity, duration: 2.2, ease: 'easeInOut' }}
                          className="w-full h-full object-contain relative z-10 select-none drop-shadow-xs"
                        />
                      </div>
                    </div>

                    <div className="flex-1 min-w-0 space-y-1.5 pt-0.5">
                      {/* Name Only - No badges */}
                      <div className="flex items-center gap-1.5 ml-0.5">
                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-700">Tejas</span>
                      </div>

                      {/* Clean Thinking Bubble with Animated Dots */}
                      <div className="bg-white border border-gray-100 rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm inline-flex items-center gap-2.5">
                        <span className="text-xs font-semibold text-slate-600">Thinking...</span>
                        <div className="flex items-center gap-1">
                          <span className="w-1.5 h-1.5 bg-[#189D91] rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                          <span className="w-1.5 h-1.5 bg-[#189D91] rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                          <span className="w-1.5 h-1.5 bg-[#189D91] rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Quick Actions (wrap onto extra rows instead of scrolling sideways, so nothing is cut off) */}
              {!handoverState && (
                <div className="px-3 pt-2 pb-1 border-t border-gray-100 flex flex-wrap gap-1.5 max-h-[84px] overflow-y-auto no-scrollbar bg-white shrink-0">
                  {getQuickActions().map((act, i) => (
                    <button
                      key={i}
                      onClick={() => handleQuickAction(act)}
                      className={`px-3 py-1.5 rounded-full text-[10px] font-bold flex items-center gap-1.5 whitespace-nowrap transition-all shadow-sm ${
                        act.type === 'UPGRADE_PRO'
                          ? 'bg-amber-100 text-amber-900 border border-amber-300 font-black'
                          : 'bg-gray-50 hover:bg-[#189D91]/10 text-slate-700 hover:text-[#189D91] border border-gray-100'
                      }`}
                    >
                      {act.icon && <act.icon size={12} className={act.type === 'UPGRADE_PRO' ? 'text-amber-600' : ''} />}
                      {act.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Login Required Notice Bar if unauthenticated */}
              {!user && (
                <div className="px-3.5 py-2 bg-gradient-to-r from-amber-50 to-orange-50 border-t border-amber-200/70 flex items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0"></span>
                    <p className="text-[11px] font-bold text-amber-900 truncate">
                      Login first to chat with Tejas
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
                      navigate(getLoginPath(), { state: { redirect: location.pathname } });
                    }}
                    className="px-2.5 py-1 bg-amber-500 hover:bg-amber-600 text-white text-[10px] font-black rounded-lg uppercase tracking-wider transition-all shrink-0 active:scale-95 flex items-center gap-1 shadow-sm"
                  >
                    <FiLogIn size={11} /> Log In
                  </button>
                </div>
              )}

              {/* Chat & Voice Input Bar */}
              <form
                onSubmit={(e) => { e.preventDefault(); handleSendMessage(); }}
                className="p-3 border-t border-gray-100 flex items-center gap-2 bg-white shrink-0"
              >
                {/* Voice Input Microphone Button */}
                <button
                  type="button"
                  onClick={() => {
                    if (!user) {
                      setExpression('happy');
                      const loginPromptMsg = {
                        role: 'assistant',
                        content: "Please log in first to use voice commands with Tejas! 🎙️🔐",
                        metadata: {
                          expression: 'happy',
                          actions: [
                            { type: 'LOGIN', label: 'Log In Now', icon: FiLogIn }
                          ]
                        },
                        createdAt: new Date().toISOString()
                      };
                      setMessages(prev => [...prev, loginPromptMsg]);
                      return;
                    }
                    isListening ? stopListening() : startListening();
                  }}
                  title={!user ? 'Login required for voice' : (isListening ? 'Stop listening' : 'Start voice command')}
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-all ${
                    isListening
                      ? 'bg-red-500 text-white animate-pulse shadow-lg ring-4 ring-red-100'
                      : 'bg-teal-50 hover:bg-teal-100 text-[#189D91]'
                  }`}
                >
                  {isListening ? <FiMicOff size={16} /> : <FiMic size={16} />}
                </button>

                <input
                  type="text"
                  disabled={isLoading}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder={
                    !user
                      ? "Ask Tejas (Login required to chat)..."
                      : isListening
                      ? "Listening to voice..."
                      : "Ask Tejas or speak command..."
                  }
                  className="flex-1 bg-gray-50 border border-transparent focus:border-[#189D91]/30 focus:bg-white focus:outline-none rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-800 transition-all"
                />

                <button
                  type="submit"
                  disabled={isLoading || !inputText.trim()}
                  className="w-10 h-10 bg-[#189D91] hover:bg-[#14847a] disabled:bg-gray-100 text-white disabled:text-gray-400 rounded-xl flex items-center justify-center shrink-0 transition-all shadow-sm active:scale-95"
                >
                  <FiSend size={15} />
                </button>
              </form>

            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Direct Pro Upgrade Modals for Voice Command Execution */}
      <SubscriptionModal
        isOpen={isSubscriptionModalOpen}
        onClose={() => setIsSubscriptionModalOpen(false)}
      />

      <B2CSubscriptionModal
        isOpen={isB2CSubscriptionModalOpen}
        onClose={() => setIsB2CSubscriptionModalOpen(false)}
      />
    </>
  );
};

export default AiAssistantWidget;
