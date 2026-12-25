import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Headphones, LoaderCircle, Mic, Paperclip, Pause, Play, Send, Square, X } from "lucide-react";
import { secureApiRequest, secureApiBlobRequest, resetSecureTransportSession } from "../../../lib/secureTransport.js";
import { persistChatAttachmentsToLocalStorage } from "../../storage/application/localStorageAdapter.js";
import { uploadChatAttachmentsToServerStorage } from "../../storage/application/serverStorageUpload.js";
import useTheme from "../../../hooks/useTheme";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { translate } from "../../../i18n/translations";
import LoadingProgress from "../../../components/common/LoadingProgress";
import { ApiErrorNotice } from "../../../components/common/AppFeedback";
import { extractPdfText } from "../../../utils/pdfTextExtractor.js";
import { extractDocxText } from "../../../utils/docxTextExtractor.js";
import { extractHtmlText } from "../../../utils/htmlTextExtractor.js";
import { createKnowledgeSourceOptions } from "./knowledgeSourceAdapter.js";
import TxtInputEnvironment from "./input-environments/documents/TxtInputEnvironment.jsx";
import MarkdownInputEnvironment from "./input-environments/documents/MarkdownInputEnvironment.jsx";
import PlainTextDocumentInputEnvironment from "./input-environments/documents/PlainTextDocumentInputEnvironment.jsx";
import { RtfInputEnvironment, OdtInputEnvironment, decodeRtf } from "./input-environments/documents/RichDocumentInputEnvironments.jsx";
import TextMessageInputEnvironment from "./input-environments/messages/TextMessageInputEnvironment.jsx";
import ChatMessageEnvironment from "./ChatMessageEnvironment.jsx";
import MarkdownMessage from "./MarkdownMessage.jsx";
import InputAttachmentActions from "./input-environments/shared/InputAttachmentActions.jsx";
import GitHubRepositoryModal from "./GitHubRepositoryModal.jsx";
import AudioInputEnvironment from "./input-environments/shared/AudioInputEnvironment.jsx";
import LiveAudioPanel from "./LiveAudioPanel.jsx";
import AttachmentPreviewContent from "./input-environments/shared/AttachmentPreviewContent.jsx";
import VersionComparison from "./input-environments/shared/VersionComparison.jsx";
import ScreenInputEnvironment from "./input-environments/shared/ScreenInputEnvironment.jsx";
import KnowledgeStructuringPanel from "./KnowledgeStructuringPanel.jsx";
import IdeaGenerationPanel from "./IdeaGenerationPanel.jsx";
import ProblemSolvingPanel from "./ProblemSolvingPanel.jsx";
import ResearchPanel from "./ResearchPanel.jsx";
import DecisionPanel from "./DecisionPanel.jsx";
import GoalPlanningPanel from "./GoalPlanningPanel.jsx";
import ProgressTrackingPanel from "./ProgressTrackingPanel.jsx";
import CommunicationPanel from "./CommunicationPanel.jsx";
import ToolUsagePanel from "./ToolUsagePanel.jsx";
import SelfImprovementPanel from "./SelfImprovementPanel.jsx";
import GitHubRepositorySelector from "./GitHubRepositorySelector.jsx";

function ChatFeatureModal({ children, onClose, label }) {
  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [onClose]);

  if (typeof document === "undefined") return null;
  return createPortal(
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center overflow-y-auto bg-black/75 p-2 backdrop-blur-sm sm:p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="my-auto max-h-[92dvh] w-full max-w-3xl overflow-y-auto overscroll-contain rounded-2xl border border-emerald-700/50 bg-gray-950 shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label={label}
      >
        {children}
      </div>
    </div>,
    document.body
  );
}

export default function ChatPage() {
  const { settings, updateSettings } = useTheme("aether");
  const location = useLocation();
  const navigate = useNavigate();
  const updateSettingsRef = useRef(updateSettings);
  updateSettingsRef.current = updateSettings;
  const userPreferences = settings.userPreferences || {};
  const userPreferencesRef = useRef(userPreferences);
  userPreferencesRef.current = userPreferences;
  const preferredChatProfileId = String(userPreferences.preferredChatProfileId || "");
  const assistantName = typeof userPreferences.assistantName === "string" && userPreferences.assistantName.trim()
    ? userPreferences.assistantName.trim()
    : "Aether";
  const t = (key) => translate(key, settings.language).replaceAll("{assistantName}", assistantName);
  const initialMessage = { role: "assistant", content: t("chat-welcome") };
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const restoredAttachmentUrlsRef = useRef(new Set());
  const attachmentPreviewRequestRef = useRef(0);
  const versionActionRequestRef = useRef(0);
  const attachmentPreviewBusyIdRef = useRef("");
  const versionActionBusyIdRef = useRef("");
  const attachmentPreviewDialogRef = useRef(null);
  const attachmentPreviewCloseButtonRef = useRef(null);
  const attachmentPreviewReturnFocusRef = useRef(null);
  const attachmentPreviewFullscreenRef = useRef(false);
  useEffect(() => () => {
    for (const url of restoredAttachmentUrlsRef.current) URL.revokeObjectURL(url);
    restoredAttachmentUrlsRef.current.clear();
  }, []);

  const [messages, setMessages] = useState([initialMessage]);
  const [inputPickerOpen, setInputPickerOpen] = useState(false);
  const [knowledgePanelOpen, setKnowledgePanelOpen] = useState(false);
  const [ideaPanelOpen, setIdeaPanelOpen] = useState(false);
  const [problemSolvingPanelOpen, setProblemSolvingPanelOpen] = useState(false);
  const [researchPanelOpen, setResearchPanelOpen] = useState(false);
  const [decisionPanelOpen, setDecisionPanelOpen] = useState(false);
  const [goalPlanningPanelOpen, setGoalPlanningPanelOpen] = useState(false);
  const [activeGoalPlan, setActiveGoalPlan] = useState(null);
  const [progressTrackingPanelOpen, setProgressTrackingPanelOpen] = useState(false);
  const [communicationPanelOpen, setCommunicationPanelOpen] = useState(false);
  const [toolUsagePanelOpen, setToolUsagePanelOpen] = useState(false);
  const [selfImprovementPanelOpen, setSelfImprovementPanelOpen] = useState(false);
  const openFeatureModal = (setOpen) => {
    setOpen(true);
  };
  const [activeInputCategory, setActiveInputCategory] = useState("media");
  const [selectedInputOption, setSelectedInputOption] = useState(null);
  const [inputOptionSearch, setInputOptionSearch] = useState("");
  const [selectedAttachmentPreview, setSelectedAttachmentPreview] = useState(null);
  useEffect(() => {
    if (!selectedAttachmentPreview) return undefined;
    attachmentPreviewReturnFocusRef.current = document.activeElement;
    attachmentPreviewCloseButtonRef.current?.focus();
    const handleEscape = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeSelectedAttachmentPreview();
      }
    };
    window.addEventListener("keydown", handleEscape);
    return () => {
      window.removeEventListener("keydown", handleEscape);
      const returnTarget = attachmentPreviewReturnFocusRef.current;
      if (returnTarget && typeof returnTarget.focus === "function" && document.contains(returnTarget)) {
        returnTarget.focus();
      }
      attachmentPreviewReturnFocusRef.current = null;
    };
  }, [selectedAttachmentPreview]);
  useEffect(() => {
    const objectUrl = selectedAttachmentPreview?.objectUrl ? selectedAttachmentPreview.dataUrl : null;
    return () => { if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [selectedAttachmentPreview]);
  const [versionCompareAnchor, setVersionCompareAnchor] = useState(null);
  const [versionComparison, setVersionComparison] = useState(null);
  const [input, setInput] = useState("");
  const [selectedImages, setSelectedImages] = useState([]);
  const [selectedDocuments, setSelectedDocuments] = useState([]);
  const [selectedTxt, setSelectedTxt] = useState(null);
  const [selectedMarkdown, setSelectedMarkdown] = useState(null);
  const [selectedPlainTextDocument, setSelectedPlainTextDocument] = useState(null);
  const [selectedRtf, setSelectedRtf] = useState(null);
  const [selectedOdt, setSelectedOdt] = useState(null);
  const [selectedHtmlDocuments, setSelectedHtmlDocuments] = useState([]);
  const [selectedEbook, setSelectedEbook] = useState(null);
  const [selectedMhtml, setSelectedMhtml] = useState(null);
  const [selectedEmail, setSelectedEmail] = useState(null);
  const [selectedOutlookMsg, setSelectedOutlookMsg] = useState(null);
  const [selectedPst, setSelectedPst] = useState(null);
  const [selectedMbox, setSelectedMbox] = useState(null);
  const [selectedSpreadsheets, setSelectedSpreadsheets] = useState([]);
  const [selectedStructuredData, setSelectedStructuredData] = useState([]);
  const [selectedPresentation, setSelectedPresentation] = useState(null);
  const [selectedDeveloperProject, setSelectedDeveloperProject] = useState(null);
  const [selectedDeveloperFiles, setSelectedDeveloperFiles] = useState([]);
  const [selectedAudio, setSelectedAudio] = useState(null);
  const [selectedVideo, setSelectedVideo] = useState(null);
  const knowledgeSources = createKnowledgeSourceOptions({
    documents: selectedDocuments,
    htmlDocuments: selectedHtmlDocuments,
    textDocuments: [selectedTxt, selectedMarkdown, selectedPlainTextDocument].filter(Boolean),
  });
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [audioRecording, setAudioRecording] = useState(false);
  const [audioWorkspaceOpen, setAudioWorkspaceOpen] = useState(false);
  const [audioRecordingPaused, setAudioRecordingPaused] = useState(false);
  const [audioRecordingElapsed, setAudioRecordingElapsed] = useState(0);
  const audioRecordingStartedAtRef = useRef(0);
  const audioRecordingAccumulatedMsRef = useRef(0);
  const [screenInputOpen, setScreenInputOpen] = useState(false);
  const imageInputRef = useRef(null);
  const documentInputRef = useRef(null);
  const htmlDocumentInputRef = useRef(null);
  const ebookInputRef = useRef(null);
  const mhtmlInputRef = useRef(null);
  const emailInputRef = useRef(null);
  const outlookMsgInputRef = useRef(null);
  const pstInputRef = useRef(null);
  const mboxInputRef = useRef(null);
  const spreadsheetInputRef = useRef(null);
  const structuredDataInputRef = useRef(null);
  const presentationInputRef = useRef(null);
  const developerProjectInputRef = useRef(null);
  const developerFilesInputRef = useRef(null);
  const developerFolderInputRef = useRef(null);
  const audioInputRef = useRef(null);
  const videoInputRef = useRef(null);
  const audioRecorderRef = useRef(null);
  const audioStreamRef = useRef(null);
  const audioChunksRef = useRef([]);
  useEffect(() => () => {
    const recorder = audioRecorderRef.current;
    if (recorder) { recorder.onstop = null; recorder.ondataavailable = null; if (recorder.state !== "inactive") recorder.stop(); }
    audioStreamRef.current?.getTracks?.().forEach((track) => track.stop());
  }, []);
  useEffect(() => {
    if (!audioRecording || audioRecordingPaused) return undefined;
    const updateElapsed = () => {
      const liveElapsed = audioRecordingStartedAtRef.current ? Date.now() - audioRecordingStartedAtRef.current : 0;
      setAudioRecordingElapsed(Math.floor((audioRecordingAccumulatedMsRef.current + liveElapsed) / 1000));
    };
    updateElapsed();
    const intervalId = window.setInterval(updateElapsed, 250);
    return () => window.clearInterval(intervalId);
  }, [audioRecording, audioRecordingPaused]);

  function toggleAudioRecordingPause() {
    const recorder = audioRecorderRef.current;
    if (!recorder || !audioRecording) return;
    if (recorder.state === "recording" && typeof recorder.pause === "function") {
      recorder.pause();
      audioRecordingAccumulatedMsRef.current += audioRecordingStartedAtRef.current ? Date.now() - audioRecordingStartedAtRef.current : 0;
      audioRecordingStartedAtRef.current = 0;
      setAudioRecordingPaused(true);
      setVoiceStatus("Recording paused. Resume when you are ready.");
    } else if (recorder.state === "paused" && typeof recorder.resume === "function") {
      recorder.resume();
      audioRecordingStartedAtRef.current = Date.now();
      setAudioRecordingPaused(false);
      setVoiceStatus("Recording audio…");
    }
  }

  const cameraInputRef = useRef(null);
  const cameraVideoRef = useRef(null);
  const cameraStreamRef = useRef(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [imageDragActive, setImageDragActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [aiProgress, setAiProgress] = useState(null);
  const [storageUploadProgress, setStorageUploadProgress] = useState(null);
  const storageUploadControllerRef = useRef(null);
  const [storageFileBusy, setStorageFileBusy] = useState("");
  const [error, setError] = useState("");
  const [apiErrorDetails, setApiErrorDetails] = useState(null);

  const [conversationId, setConversationId] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [colorPickerOpen, setColorPickerOpen] = useState(false);
  const [historyExpanded, setHistoryExpanded] = useState(true);
  const [workspaceExpanded, setWorkspaceExpanded] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  const handleProfileLogout = async () => {
    try {
      await secureApiRequest("/auth/logout", { method: "POST", token: getToken() });
    } catch (logoutError) {
      console.error("Logout API failed:", logoutError);
    } finally {
      sessionStorage.removeItem("accessToken");
      sessionStorage.removeItem("user");
      resetSecureTransportSession();
      setProfileModalOpen(false);
      navigate("/login", { replace: true });
    }
  };

  const [profiles, setProfiles] = useState([]);
  const profilesRef = useRef(profiles);
  profilesRef.current = profiles;
  const [selectedProfileId, setSelectedProfileId] = useState(preferredChatProfileId);
  const responseLanguage = userPreferences.responseLanguage || "auto";
  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState("");
  const voiceRecorderRef = useRef(null);
  const voiceStreamRef = useRef(null);
  const voiceCaptureBusyRef = useRef(false);
  const voiceCaptureFailedRef = useRef(false);
  const lastSpokenMessageRef = useRef("");

  const getToken = () => null;

  useEffect(() => {
    const token = getToken();
    let cancelled = false;
    secureApiRequest("/user-settings", { token })
      .then((result) => {
        if (cancelled || result?.success !== true || !result?.data?.preferences) return;
        const preferences = result.data.preferences;
        updateSettingsRef.current({ userPreferences: preferences });
        const savedProfileId = String(preferences.preferredChatProfileId || "");
        setSelectedProfileId((currentId) => currentId || (profilesRef.current.some((profile) => String(profile.id) === savedProfileId) ? savedProfileId : ""));
        const savedName = typeof preferences.assistantName === "string" && preferences.assistantName.trim()
          ? preferences.assistantName.trim()
          : "Aether";
        setMessages((current) => current.length === 1 && current[0].role === "assistant"
          ? [{ ...current[0], content: translate("chat-welcome", settings.language).replaceAll("{assistantName}", savedName) }]
          : current);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [settings.language]);

  const loadConversations = useCallback(async () => {
    const token = getToken();

    setHistoryLoading(true);

    try {
      const result = await secureApiRequest("/ai/conversations", { token });
      if (result?.success !== true) {
        throw new Error(result?.message || "Unable to load chat history.");
      }

      setConversations(Array.isArray(result.data) ? result.data : []);
    } catch (err) {
      console.error("Chat history error:", err);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  const loadProfiles = useCallback(async () => {
    const token = getToken();

    try {
      const result = await secureApiRequest("/ai/profiles", { token });
      if (result?.success !== true) {
        throw new Error(result?.message || "Unable to load AI Profiles.");
      }

      const availableProfiles = Array.isArray(result.data) ? result.data : [];

      setProfiles(availableProfiles);

      // If a previously selected profile is no longer available,
      // return to the default assistant.
      setSelectedProfileId((currentId) => {
        if (currentId && availableProfiles.some((profile) => String(profile.id) === currentId)) return currentId;
        const preferredId = String(userPreferencesRef.current.preferredChatProfileId || "");
        return availableProfiles.some((profile) => String(profile.id) === preferredId) ? preferredId : "";
      });
    } catch (err) {
      console.error("AI Profiles error:", err);
      setError(err.message || "Unable to load AI Profiles.");
    }
  }, []);

  useEffect(() => {
    loadConversations();
    loadProfiles();
  }, [loadConversations, loadProfiles]);

  useEffect(() => () => {
    voiceRecorderRef.current?.stop?.();
    voiceStreamRef.current?.getTracks?.().forEach((track) => track.stop());
    cameraStreamRef.current?.getTracks?.().forEach((track) => track.stop());
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  }, []);

  useEffect(() => {
    if (!cameraOpen || !cameraVideoRef.current || !cameraStreamRef.current) return undefined;
    const video = cameraVideoRef.current;
    const stream = cameraStreamRef.current;
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    const startPlayback = () => {
      video.play?.().catch((playError) => {
        setCameraError(playError?.name === "NotAllowedError"
          ? "Browser blocked camera playback. Click the preview and allow playback, then try again."
          : "Unable to start the camera preview. Check browser permissions and try again.");
      });
    };
    if (video.readyState >= 1) startPlayback();
    else video.onloadedmetadata = startPlayback;
    return () => { video.onloadedmetadata = null; };
  }, [cameraOpen]);

  useEffect(() => {
    if (!userPreferences.voiceOutput || typeof window === "undefined" || !window.speechSynthesis) {
      if (typeof window !== "undefined") window.speechSynthesis?.cancel?.();
      return undefined;
    }
    const latestAssistant = [...messages].reverse().find((item) => item.role === "assistant");
    if (!latestAssistant?.content || loading || latestAssistant.content === initialMessage.content ||
        latestAssistant.content === lastSpokenMessageRef.current) return undefined;
    lastSpokenMessageRef.current = latestAssistant.content;
    const utterance = new SpeechSynthesisUtterance(latestAssistant.content);
    const language = responseLanguage !== "auto" ? responseLanguage : userPreferences.responseLanguage || settings.language || "en";
    utterance.lang = ({ mr: "mr-IN", hi: "hi-IN", en: "en-IN" })[language] || "en-IN";
    const voices = window.speechSynthesis.getVoices();
    const matchingVoice = voices.find((voice) => voice.lang.toLowerCase().startsWith(utterance.lang.slice(0, 2)));
    if (matchingVoice) utterance.voice = matchingVoice;
    utterance.rate = userPreferences.voiceStyle === "futuristic" ? 1.04 : 0.96;
    utterance.pitch = userPreferences.voiceStyle === "futuristic" ? 0.88 : 1;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
    return () => window.speechSynthesis.cancel();
  }, [messages, loading, responseLanguage, userPreferences.voiceOutput, userPreferences.voiceStyle, userPreferences.responseLanguage, settings.language]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [messages, loading]);

  async function createConversation(token, profileId = null) {
    const result = await secureApiRequest("/ai/conversations", {
      method: "POST",
      token,
      body: {
        title: "New Chat",
        profileId: profileId ? Number(profileId) : null,
      },
    });
    if (result?.success !== true) {
      throw new Error(result?.message || "Unable to create a new conversation.");
    }

    setConversationId(result.data.id);
    await loadConversations();

    return result.data.id;
  }

  async function openConversation(id) {
    if (loading) return;

    attachmentPreviewRequestRef.current += 1;
    versionActionRequestRef.current += 1;
    setVersionComparison(null);
    setVersionCompareAnchor(null);
    if (attachmentPreviewBusyIdRef.current) {
      const busyId = attachmentPreviewBusyIdRef.current;
      attachmentPreviewBusyIdRef.current = "";
      setStorageFileBusy((current) => current === busyId ? "" : current);
    }
    if (versionActionBusyIdRef.current) {
      const busyId = versionActionBusyIdRef.current;
      versionActionBusyIdRef.current = "";
      setStorageFileBusy((current) => current === busyId ? "" : current);
    }
    setSelectedAttachmentPreview(null);

    const token = getToken();

    setLoading(true);
    setError("");
    const previousRestoredAttachmentUrls = new Set(restoredAttachmentUrlsRef.current);

    try {
      const result = await secureApiRequest(`/ai/conversations/${id}/messages`, { token });
      if (result?.success !== true) {
        throw new Error(result?.message || "Unable to open this conversation.");
      }

      const conversation = result.data.conversation;
      const savedProfileId = conversation.profile_id;

      setConversationId(conversation.id);

      // Restore the AI Profile saved with this conversation.
      if (savedProfileId === null || savedProfileId === undefined) {
        setSelectedProfileId("");
      } else {
        const profileIsAvailable = profiles.some(
          (profile) => Number(profile.id) === Number(savedProfileId),
        );

        setSelectedProfileId(profileIsAvailable ? String(savedProfileId) : "");

        if (!profileIsAvailable) {
          setError(
            "This conversation's AI Profile is unavailable. Select its original enabled profile before continuing.",
          );
        }
      }

      const savedMessages = Array.isArray(result.data.messages)
        ? result.data.messages
        : [];

      const restoredMessages = await Promise.all(savedMessages.map(async (item) => {
        const storageReferences = Array.isArray(item.attachments)
          ? item.attachments.filter((attachment) => attachment && typeof attachment.id === "string" && attachment.id.trim())
          : [];
        const imageReferences = storageReferences.filter((attachment) =>
          String(attachment.mimeType || "").toLowerCase().startsWith("image/")
          || /\.(avif|bmp|gif|jpe?g|png|svg|webp)$/i.test(attachment.fileName || ""),
        );
        const restoredImagePreviews = await Promise.all(imageReferences.map(async (attachment) => {
          try {
            const fileResult = await secureApiBlobRequest(
              `/storage/user/files/${encodeURIComponent(attachment.id)}/content`,
              { token },
            );
            const objectUrl = URL.createObjectURL(fileResult.blob);
            restoredAttachmentUrlsRef.current.add(objectUrl);
            return objectUrl;
          } catch (attachmentError) {
            console.warn("Unable to restore a chat image attachment:", attachment.fileName, attachmentError);
            return null;
          }
        }));
        return {
          id: item.id,
          serverMessageId: item.id,
          idempotencyKey: item.idempotency_key || null,
          processingStatus: item.processing_status || "completed",
          processingError: item.processing_error || null,
          role: item.role,
          content: item.content,
          serverStorageAttachments: storageReferences.filter((attachment) => attachment.category !== "ai-generated"),
          generatedFiles: storageReferences.filter((attachment) => attachment.category === "ai-generated"),
          hasAttachments: storageReferences.length > 0,
          attachmentNames: storageReferences.map((attachment) => attachment.fileName).filter(Boolean),
          imagePreviews: restoredImagePreviews.filter(Boolean),
        };
      }));

      for (const url of previousRestoredAttachmentUrls) {
        URL.revokeObjectURL(url);
        restoredAttachmentUrlsRef.current.delete(url);
      }
      setMessages(restoredMessages.length > 0 ? restoredMessages : [initialMessage]);

      setSidebarOpen(false);
    } catch (err) {
      setError(err.message || "Unable to open conversation.");
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  }

  async function toggleVoiceInput() {
    if (voiceCaptureBusyRef.current) {
      const recorder = voiceRecorderRef.current;
      if (recorder && recorder.state !== "inactive") {
        setVoiceStatus("Finishing voice recording…");
        recorder.stop();
      }
      return;
    }
    if (typeof window === "undefined") return;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setVoiceStatus("Voice input requires a secure connection (HTTPS or localhost) and a supported browser.");
      return;
    }

    voiceCaptureBusyRef.current = true;
    voiceCaptureFailedRef.current = false;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      const supportedMime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"]
        .find((type) => MediaRecorder.isTypeSupported?.(type));
      const recorder = supportedMime ? new MediaRecorder(stream, { mimeType: supportedMime }) : new MediaRecorder(stream);
      voiceStreamRef.current = stream;
      voiceRecorderRef.current = recorder;
      const chunks = [];
      recorder.ondataavailable = (event) => {
        if (event.data?.size) chunks.push(event.data);
        const totalBytes = chunks.reduce((sum, chunk) => sum + chunk.size, 0);
        if (totalBytes > 10 * 1024 * 1024 && recorder.state === "recording") {
          voiceCaptureFailedRef.current = true;
          setVoiceStatus("Voice recording reached the 10 MB limit. Please try a shorter recording.");
          recorder.stop();
        }
      };
      recorder.onerror = () => {
        voiceCaptureFailedRef.current = true;
        setVoiceStatus("Voice recording failed. Please try again.");
        if (recorder.state !== "inactive") recorder.stop();
      };
      recorder.onstop = async () => {
        stream.getTracks?.().forEach((track) => track.stop());
        voiceStreamRef.current = null;
        voiceRecorderRef.current = null;
        try {
          if (voiceCaptureFailedRef.current) return;
          const rawType = String(recorder.mimeType || chunks[0]?.type || "audio/webm").split(";")[0].toLowerCase();
          const extension = rawType === "audio/mp4" ? "mp4" : rawType === "audio/ogg" ? "ogg" : "webm";
          const blob = new Blob(chunks, { type: rawType });
          if (!blob.size) {
            setVoiceStatus("No speech audio was captured. Please try again.");
            return;
          }
          if (blob.size > 10 * 1024 * 1024) {
            setVoiceStatus("Voice recording must be 10 MB or smaller.");
            return;
          }
          setVoiceStatus("Transcribing speech and detecting its language…");
          const file = new File([blob], `voice-input-${Date.now()}.${extension}`, { type: rawType });
          const dataUrl = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Unable to read voice recording."));
            reader.onerror = () => reject(new Error("Unable to read voice recording."));
            reader.readAsDataURL(file);
          });
          const result = await secureApiRequest("/ai/transcribe-audio", {
            method: "POST",
            token: getToken(),
            body: {
              audio: { dataUrl, fileName: file.name },
              responseLanguage,
            },
          });
          const transcript = result?.data?.transcript;
          if (result?.success !== true || typeof transcript !== "string" || !transcript.trim()) {
            throw new Error(result?.message || "No speech could be recognized. Please try again.");
          }
          setInput((previous) => `${previous} ${transcript.trim()}`.trim());
          setVoiceStatus("Voice input added. You can review the transcript before sending.");
          inputRef.current?.focus();
        } catch (error) {
          setVoiceStatus(error?.message || "Voice transcription failed. Please try again.");
        } finally {
          voiceCaptureBusyRef.current = false;
          voiceCaptureFailedRef.current = false;
          setVoiceListening(false);
        }
      };
      recorder.start(250);
      setVoiceListening(true);
      setVoiceStatus("Listening… speak naturally in Marathi, Hindi, English or a mix. Press the mic again to finish.");
    } catch (error) {
      voiceStreamRef.current?.getTracks?.().forEach((track) => track.stop());
      voiceStreamRef.current = null;
      voiceRecorderRef.current = null;
      voiceCaptureBusyRef.current = false;
      setVoiceListening(false);
      setVoiceStatus(error?.name === "NotAllowedError"
        ? "Microphone permission was denied. Allow microphone access in your browser."
        : error?.message || "Unable to start voice input.");
    }
  }

  function addImageFiles(fileList) {
    const files = Array.from(fileList || []).filter((file) => file && file.type?.startsWith("image/"));
    if (!files.length) return;
    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (files.some((file) => !allowedTypes.includes(file.type))) { setError("Choose JPEG, PNG, WEBP or GIF images."); return; }
    if (selectedImages.length + files.length > 20) { setError("A maximum of 20 images can be attached to one message."); return; }
    const currentBytes = selectedImages.reduce((sum, image) => sum + image.sizeBytes, 0);
    const incomingBytes = files.reduce((sum, file) => sum + file.size, 0);
    if (files.some((file) => file.size > 5 * 1024 * 1024)) { setError("Each image must be 5 MB or smaller."); return; }
    if (currentBytes + incomingBytes + selectedDocuments.reduce((sum, item) => sum + item.sizeBytes, 0) + selectedHtmlDocuments.reduce((sum, item) => sum + item.sizeBytes, 0) + (selectedEbook?.sizeBytes || 0) + (selectedMhtml?.sizeBytes || 0) + (selectedEmail?.sizeBytes || 0) + (selectedOutlookMsg?.sizeBytes || 0) + (selectedPst?.sizeBytes || 0) + (selectedMbox?.sizeBytes || 0) + selectedSpreadsheets.reduce((sum, item) => sum + item.sizeBytes, 0) + selectedStructuredData.reduce((sum, item) => sum + item.sizeBytes, 0) + (selectedPresentation?.sizeBytes || 0) + selectedDeveloperFiles.reduce((sum, item) => sum + item.sizeBytes, 0) + (selectedDeveloperProject?.sizeBytes || 0) + (selectedAudio?.sizeBytes || 0) + (selectedVideo?.sizeBytes || 0) > 40 * 1024 * 1024) { setError("All attached images and documents together must be 40 MB or smaller."); return; }
    Promise.all(files.map((file) => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => typeof reader.result === "string" ? resolve({ dataUrl: reader.result, fileName: file.name || "pasted-image", mimeType: file.type, sizeBytes: file.size }) : reject(new Error("Unable to read image."));
      reader.onerror = () => reject(new Error("Unable to read image."));
      reader.readAsDataURL(file);
    }))).then((loaded) => { setSelectedImages((previous) => [...previous, ...loaded]); setError(""); })
      .catch(() => setError("Unable to read one or more images. Please try again."));
  }

  function handleImageSelection(event) {
    addImageFiles(event.target.files);
    event.target.value = "";
  }
  function addDocumentFiles(fileList) {
    const incomingFiles = Array.from(fileList || []).filter(Boolean);
    if (!incomingFiles.length) return;
    const supportedDocument = /\.(pdf|doc|docx|odt|txt|rtf|md|log|ya?ml|sql|tex)$/i;
    const unsupportedFiles = incomingFiles.filter((file) => !supportedDocument.test(file.name || ""));
    if (unsupportedFiles.length) {
      setError("Unsupported document format: " + unsupportedFiles.map((file) => file.name).join(", ") + ". Choose PDF, DOC, DOCX, ODT, TXT, RTF, MD, LOG, YAML, SQL or LaTeX.");
      return;
    }
    const files = incomingFiles;
    const allowed = new Set(["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "text/plain", "application/rtf", "text/rtf", "application/vnd.oasis.opendocument.text", "text/markdown", "text/x-markdown", "application/yaml", "application/x-yaml", "text/yaml", "text/x-yaml", "application/sql", "application/x-sql", "text/x-sql", "text/x-tex", "application/x-tex", "application/octet-stream", ""]);
    if (files.some((file) => !allowed.has(file.type))) { setError("Choose PDF, DOCX, ODT, TXT, RTF, MD, LOG, YAML, SQL or LaTeX documents."); return; }
    if (selectedDocuments.length + files.length > 5) { setError("A maximum of 5 documents can be attached to one message."); return; }
    const currentBytes = selectedDocuments.reduce((sum, item) => sum + item.sizeBytes, 0) + selectedHtmlDocuments.reduce((sum, item) => sum + item.sizeBytes, 0);
    const incomingBytes = files.reduce((sum, file) => sum + file.size, 0);
    if (files.some((file) => file.size > 10 * 1024 * 1024)) { setError("Each document must be 10 MB or smaller."); return; }
    if (currentBytes + incomingBytes > 20 * 1024 * 1024 || currentBytes + incomingBytes + selectedImages.reduce((sum, item) => sum + item.sizeBytes, 0) + (selectedEbook?.sizeBytes || 0) + (selectedMhtml?.sizeBytes || 0) + (selectedEmail?.sizeBytes || 0) + (selectedOutlookMsg?.sizeBytes || 0) + (selectedPst?.sizeBytes || 0) + (selectedMbox?.sizeBytes || 0) + selectedSpreadsheets.reduce((sum, item) => sum + item.sizeBytes, 0) + selectedStructuredData.reduce((sum, item) => sum + item.sizeBytes, 0) + (selectedPresentation?.sizeBytes || 0) + selectedDeveloperFiles.reduce((sum, item) => sum + item.sizeBytes, 0) + (selectedDeveloperProject?.sizeBytes || 0) + (selectedAudio?.sizeBytes || 0) > 40 * 1024 * 1024) { setError("Documents must total 20 MB or less, and all attachments together must total 40 MB or less."); return; }
    Promise.all(files.map((file) => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          if (typeof reader.result !== "string") return reject(new Error("Unable to read document."));
          const extension = String(file.name || "").split(".").pop().toLowerCase();
          const mimeType = extension === "pdf" ? "application/pdf"
            : extension === "docx" ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            : extension === "rtf" ? "application/rtf"
            : extension === "odt" ? "application/vnd.oasis.opendocument.text"
            : "text/plain";
          const dataUrl = reader.result.replace(/^data:[^;]+;base64,/, `data:${mimeType};base64,`);
          const extractedText = extension === "pdf" ? await extractPdfText(file, { ocrLanguages: "eng+hin+mar" })
            : extension === "docx" ? await extractDocxText(file)
              : ["txt", "md", "log", "yaml", "yml", "sql", "tex"].includes(extension) ? await file.text() : null;
          resolve({ dataUrl, fileName: file.name, mimeType, sizeBytes: file.size, ...(extractedText ? { extractedText } : {}) });
        } catch (error) {
          reject(error);
        }
      };
      reader.onerror = () => reject(new Error("Unable to read document."));
      reader.readAsDataURL(file);
    }))).then((loaded) => { setSelectedDocuments((previous) => [...previous, ...loaded]); setError(""); })
      .catch((error) => setError(error?.message || "Unable to read one or more documents. Please try again."));
  }

  function handleDocumentSelection(event) {
    addDocumentFiles(event.target.files);
    event.target.value = "";
  }
  function addHtmlDocumentFiles(fileList) {
    const files = Array.from(fileList || []).filter((file) => file && /\.(html?|xhtml)$/i.test(file.name || ""));
    if (!files.length) return;
    if (selectedHtmlDocuments.length + files.length > 5) { setError("A maximum of 5 HTML web documents can be attached to one message."); return; }
    if (files.some((file) => file.type && !["text/html", "application/xhtml+xml", "application/octet-stream"].includes(file.type))) { setError("Choose HTML, HTM or XHTML web documents."); return; }
    const currentBytes = selectedHtmlDocuments.reduce((sum, item) => sum + item.sizeBytes, 0), incomingBytes = files.reduce((sum, file) => sum + file.size, 0);
    const otherBytes = selectedImages.reduce((sum, item) => sum + item.sizeBytes, 0) + selectedDocuments.reduce((sum, item) => sum + item.sizeBytes, 0) + selectedSpreadsheets.reduce((sum, item) => sum + item.sizeBytes, 0) + selectedStructuredData.reduce((sum, item) => sum + item.sizeBytes, 0) + (selectedPresentation?.sizeBytes || 0) + selectedDeveloperFiles.reduce((sum, item) => sum + item.sizeBytes, 0) + (selectedDeveloperProject?.sizeBytes || 0) + (selectedAudio?.sizeBytes || 0) + (selectedVideo?.sizeBytes || 0) + (selectedMhtml?.sizeBytes || 0) + (selectedEmail?.sizeBytes || 0) + (selectedOutlookMsg?.sizeBytes || 0) + (selectedPst?.sizeBytes || 0) + (selectedMbox?.sizeBytes || 0);
    if (files.some((file) => file.size > 5 * 1024 * 1024) || currentBytes + incomingBytes > 15 * 1024 * 1024) { setError("Each HTML document must be 5 MB or smaller and all HTML documents together must be 15 MB or smaller."); return; }
    if (otherBytes + currentBytes + incomingBytes > 40 * 1024 * 1024) { setError("All attachments together must total 40 MB or less."); return; }
    Promise.all(files.map((file) => new Promise((resolve, reject) => {
      const reader = new FileReader();
      const mimeType = /\.xhtml$/i.test(file.name) ? "application/xhtml+xml" : "text/html";
      reader.onload = async () => {
        try {
          if (typeof reader.result !== "string") return reject(new Error("Unable to read HTML document."));
          const extractedText = await extractHtmlText(file);
          resolve({ dataUrl: reader.result.replace(/^data:[^;]+;base64,/, `data:${mimeType};base64,`), fileName: file.name, mimeType, sizeBytes: file.size, extractedText });
        } catch (error) { reject(error); }
      };
      reader.onerror = () => reject(new Error("Unable to read HTML document."));
      reader.readAsDataURL(file);
    }))).then((loaded) => { setSelectedHtmlDocuments((previous) => [...previous, ...loaded]); setError(""); }).catch(() => setError("Unable to read one or more HTML documents."));
  }
  function handleHtmlDocumentSelection(event) { addHtmlDocumentFiles(event.target.files); event.target.value = ""; }
  function addEbookFile(fileList) {
    const files = Array.from(fileList || []).filter((file) => file && /\.epub$/i.test(file.name || ""));
    if (!files.length) return;
    if (files.length > 1 || selectedEbook) { setError("Attach one EPUB eBook at a time. Remove the current eBook before replacing it."); return; }
    const file = files[0];
    if (file.type && !["application/epub+zip", "application/zip", "application/octet-stream"].includes(file.type)) { setError("Choose a valid EPUB eBook file."); return; }
    const otherBytes = selectedImages.reduce((sum,item)=>sum+item.sizeBytes,0)+selectedDocuments.reduce((sum,item)=>sum+item.sizeBytes,0)+selectedHtmlDocuments.reduce((sum,item)=>sum+item.sizeBytes,0)+(selectedEbook?.sizeBytes||0)+selectedSpreadsheets.reduce((sum,item)=>sum+item.sizeBytes,0)+selectedStructuredData.reduce((sum,item)=>sum+item.sizeBytes,0)+(selectedPresentation?.sizeBytes||0)+selectedDeveloperFiles.reduce((sum,item)=>sum+item.sizeBytes,0)+(selectedDeveloperProject?.sizeBytes||0)+(selectedAudio?.sizeBytes||0)+(selectedVideo?.sizeBytes||0) + (selectedMhtml?.sizeBytes || 0) + (selectedEmail?.sizeBytes || 0) + (selectedOutlookMsg?.sizeBytes || 0) + (selectedPst?.sizeBytes || 0) + (selectedMbox?.sizeBytes || 0);
    if (file.size > 15 * 1024 * 1024) { setError("An EPUB eBook must be 15 MB or smaller."); return; }
    if (otherBytes + file.size > 40 * 1024 * 1024) { setError("All attachments together must total 40 MB or less."); return; }
    const reader = new FileReader();
    reader.onload = () => { if (typeof reader.result !== "string") { setError("Unable to read EPUB eBook."); return; } const dataUrl = reader.result.replace(/^data:[^;]+;base64,/, "data:application/epub+zip;base64,"); setSelectedEbook({ dataUrl, fileName: file.name, sizeBytes: file.size }); setError(""); };
    reader.onerror = () => setError("Unable to read EPUB eBook.");
    reader.readAsDataURL(file);
  }
  function handleEbookSelection(event) { addEbookFile(event.target.files); event.target.value = ""; }

  function addMhtmlFile(fileList) {
    const files = Array.from(fileList || []).filter((file) => file && /\.(mhtml|mht)$/i.test(file.name || ""));
    if (!files.length) return;
    if (files.length > 1 || selectedMhtml) { setError("Attach one MHTML web archive at a time. Remove the current archive before replacing it."); return; }
    const file = files[0];
    if (file.size > 15 * 1024 * 1024) { setError("An MHTML web archive must be 15 MB or smaller."); return; }
    const otherBytes = selectedImages.reduce((sum,item)=>sum+item.sizeBytes,0)+selectedDocuments.reduce((sum,item)=>sum+item.sizeBytes,0)+selectedHtmlDocuments.reduce((sum,item)=>sum+item.sizeBytes,0)+(selectedEbook?.sizeBytes||0)+selectedSpreadsheets.reduce((sum,item)=>sum+item.sizeBytes,0)+selectedStructuredData.reduce((sum,item)=>sum+item.sizeBytes,0)+(selectedPresentation?.sizeBytes||0)+selectedDeveloperFiles.reduce((sum,item)=>sum+item.sizeBytes,0)+(selectedDeveloperProject?.sizeBytes||0)+(selectedAudio?.sizeBytes||0)+(selectedVideo?.sizeBytes||0) + (selectedMhtml?.sizeBytes || 0) + (selectedEmail?.sizeBytes || 0) + (selectedOutlookMsg?.sizeBytes || 0) + (selectedPst?.sizeBytes || 0) + (selectedMbox?.sizeBytes || 0);
    if (otherBytes + file.size > 40 * 1024 * 1024) { setError("All attachments together must total 40 MB or less."); return; }
    const reader = new FileReader();
    reader.onload = () => { if (typeof reader.result !== "string") { setError("Unable to read MHTML web archive."); return; } const dataUrl = reader.result.replace(/^data:[^;]+;base64,/, "data:application/x-mimearchive;base64,"); setSelectedMhtml({ dataUrl, fileName: file.name, sizeBytes: file.size }); setError(""); };
    reader.onerror = () => setError("Unable to read MHTML web archive.");
    reader.readAsDataURL(file);
  }
  function handleMhtmlSelection(event) { addMhtmlFile(event.target.files); event.target.value = ""; }

  function addEmailFile(fileList) {
    const files = Array.from(fileList || []).filter((file) => file && /\.eml$/i.test(file.name || ""));
    if (!files.length) return;
    if (files.length > 1 || selectedEmail) { setError("Attach one EML email at a time. Remove the current email before replacing it."); return; }
    const file = files[0];
    if (file.size > 15 * 1024 * 1024) { setError("An EML email file must be 15 MB or smaller."); return; }
    const otherBytes = selectedImages.reduce((sum,item)=>sum+item.sizeBytes,0)+selectedDocuments.reduce((sum,item)=>sum+item.sizeBytes,0)+selectedHtmlDocuments.reduce((sum,item)=>sum+item.sizeBytes,0)+(selectedEbook?.sizeBytes||0)+(selectedMhtml?.sizeBytes||0)+(selectedPst?.sizeBytes||0)+(selectedMbox?.sizeBytes||0)+selectedSpreadsheets.reduce((sum,item)=>sum+item.sizeBytes,0)+selectedStructuredData.reduce((sum,item)=>sum+item.sizeBytes,0)+(selectedPresentation?.sizeBytes||0)+selectedDeveloperFiles.reduce((sum,item)=>sum+item.sizeBytes,0)+(selectedDeveloperProject?.sizeBytes||0)+(selectedAudio?.sizeBytes||0)+(selectedVideo?.sizeBytes||0);
    if (otherBytes + file.size > 40 * 1024 * 1024) { setError("All attachments together must total 40 MB or less."); return; }
    const reader = new FileReader();
    reader.onload = () => { if (typeof reader.result !== "string") { setError("Unable to read EML email."); return; } const dataUrl = reader.result.replace(/^data:[^;]+;base64,/, "data:message/rfc822;base64,"); setSelectedEmail({ dataUrl, fileName: file.name, sizeBytes: file.size }); setError(""); };
    reader.onerror = () => setError("Unable to read EML email.");
    reader.readAsDataURL(file);
  }
  function handleEmailSelection(event) { addEmailFile(event.target.files); event.target.value = ""; }

  function addOutlookMsgFile(fileList) {
    const files = Array.from(fileList || []).filter((file) => file && /\.msg$/i.test(file.name || ""));
    if (!files.length) return;
    if (files.length > 1 || selectedOutlookMsg) { setError("Attach one Outlook MSG email at a time. Remove the current email before replacing it."); return; }
    const file = files[0];
    if (file.size > 15 * 1024 * 1024) { setError("An Outlook MSG file must be 15 MB or smaller."); return; }
    const otherBytes = selectedImages.reduce((sum,item)=>sum+item.sizeBytes,0)+selectedDocuments.reduce((sum,item)=>sum+item.sizeBytes,0)+selectedHtmlDocuments.reduce((sum,item)=>sum+item.sizeBytes,0)+(selectedEbook?.sizeBytes||0)+(selectedMhtml?.sizeBytes||0)+(selectedEmail?.sizeBytes||0)+(selectedPst?.sizeBytes||0)+(selectedMbox?.sizeBytes||0)+selectedSpreadsheets.reduce((sum,item)=>sum+item.sizeBytes,0)+selectedStructuredData.reduce((sum,item)=>sum+item.sizeBytes,0)+(selectedPresentation?.sizeBytes||0)+selectedDeveloperFiles.reduce((sum,item)=>sum+item.sizeBytes,0)+(selectedDeveloperProject?.sizeBytes||0)+(selectedAudio?.sizeBytes||0)+(selectedVideo?.sizeBytes||0);
    if (otherBytes + file.size > 40 * 1024 * 1024) { setError("All attachments together must total 40 MB or less."); return; }
    const reader = new FileReader();
    reader.onload = () => { if (typeof reader.result !== "string") { setError("Unable to read Outlook MSG email."); return; } const dataUrl = reader.result.replace(/^data:[^;]+;base64,/, "data:application/vnd.ms-outlook;base64,"); setSelectedOutlookMsg({ dataUrl, fileName: file.name, sizeBytes: file.size }); setError(""); };
    reader.onerror = () => setError("Unable to read Outlook MSG email.");
    reader.readAsDataURL(file);
  }
  function handleOutlookMsgSelection(event) { addOutlookMsgFile(event.target.files); event.target.value = ""; }
  function addPstFile(fileList) {
    const files = Array.from(fileList || []).filter((file) => file && /\.pst$/i.test(file.name || ""));
    if (!files.length) return;
    if (files.length > 1 || selectedPst) { setError("Attach one Outlook PST mailbox archive at a time. Remove the current archive before replacing it."); return; }
    const file = files[0];
    if (file.size > 20 * 1024 * 1024) { setError("An Outlook PST archive must be 20 MB or smaller."); return; }
    const otherBytes = selectedImages.reduce((sum,item)=>sum+item.sizeBytes,0)+selectedDocuments.reduce((sum,item)=>sum+item.sizeBytes,0)+selectedHtmlDocuments.reduce((sum,item)=>sum+item.sizeBytes,0)+(selectedEbook?.sizeBytes||0)+(selectedMhtml?.sizeBytes||0)+(selectedEmail?.sizeBytes||0)+(selectedOutlookMsg?.sizeBytes||0)+(selectedPst?.sizeBytes||0)+(selectedMbox?.sizeBytes||0)+selectedSpreadsheets.reduce((sum,item)=>sum+item.sizeBytes,0)+selectedStructuredData.reduce((sum,item)=>sum+item.sizeBytes,0)+(selectedPresentation?.sizeBytes||0)+selectedDeveloperFiles.reduce((sum,item)=>sum+item.sizeBytes,0)+(selectedDeveloperProject?.sizeBytes||0)+(selectedAudio?.sizeBytes||0)+(selectedVideo?.sizeBytes||0);
    if (otherBytes + file.size > 40 * 1024 * 1024) { setError("All attachments together must total 40 MB or less."); return; }
    const reader = new FileReader();
    reader.onload = () => { if (typeof reader.result !== "string") { setError("Unable to read Outlook PST archive."); return; } const dataUrl = reader.result.replace(/^data:[^;]+;base64,/, "data:application/vnd.ms-outlook-pst;base64,"); setSelectedPst({ dataUrl, fileName: file.name, sizeBytes: file.size }); setError(""); };
    reader.onerror = () => setError("Unable to read Outlook PST archive.");
    reader.readAsDataURL(file);
  }
  function handlePstSelection(event) { addPstFile(event.target.files); event.target.value = ""; }
  function addMboxFile(fileList) {
    const files = Array.from(fileList || []).filter((file) => file && /\.(?:mbox|mbx)$/i.test(file.name || ""));
    if (!files.length) return;
    if (files.length > 1 || selectedMbox) { setError("Attach one MBOX mailbox archive at a time. Remove the current archive before replacing it."); return; }
    const file = files[0];
    if (file.size > 15 * 1024 * 1024) { setError("An MBOX archive must be 15 MB or smaller."); return; }
    const otherBytes = selectedImages.reduce((sum, item) => sum + item.sizeBytes, 0)
      + selectedDocuments.reduce((sum, item) => sum + item.sizeBytes, 0)
      + selectedHtmlDocuments.reduce((sum, item) => sum + item.sizeBytes, 0)
      + (selectedEbook?.sizeBytes || 0) + (selectedMhtml?.sizeBytes || 0)
      + (selectedEmail?.sizeBytes || 0) + (selectedOutlookMsg?.sizeBytes || 0) + (selectedPst?.sizeBytes || 0) + (selectedMbox?.sizeBytes || 0)
      + selectedSpreadsheets.reduce((sum, item) => sum + item.sizeBytes, 0)
      + selectedStructuredData.reduce((sum, item) => sum + item.sizeBytes, 0)
      + (selectedPresentation?.sizeBytes || 0)
      + selectedDeveloperFiles.reduce((sum, item) => sum + item.sizeBytes, 0)
      + (selectedDeveloperProject?.sizeBytes || 0) + (selectedAudio?.sizeBytes || 0) + (selectedVideo?.sizeBytes || 0);
    if (otherBytes + file.size > 40 * 1024 * 1024) { setError("All attachments together must total 40 MB or less."); return; }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") { setError("Unable to read MBOX mailbox archive."); return; }
      const dataUrl = reader.result.replace(/^data:[^;]+;base64,/, "data:application/mbox;base64,");
      setSelectedMbox({ dataUrl, fileName: file.name, sizeBytes: file.size });
      setError("");
    };
    reader.onerror = () => setError("Unable to read MBOX mailbox archive.");
    reader.readAsDataURL(file);
  }
  function handleMboxSelection(event) { addMboxFile(event.target.files); event.target.value = ""; }

  function addSpreadsheetFiles(fileList) {
    const files = Array.from(fileList || []).filter((file) => file && /\.(csv|xlsx|ods)$/i.test(file.name || ""));
    if (!files.length) return;
    const allowed = new Set(["text/csv", "application/csv", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/vnd.oasis.opendocument.spreadsheet", "application/octet-stream", ""]);
    if (files.some((file) => !allowed.has(file.type))) { setError("Choose CSV, XLSX or ODS spreadsheets."); return; }
    if (selectedSpreadsheets.length + files.length > 5) { setError("A maximum of 5 spreadsheets can be attached to one message."); return; }
    const currentBytes = selectedSpreadsheets.reduce((sum, item) => sum + item.sizeBytes, 0);
    const incomingBytes = files.reduce((sum, file) => sum + file.size, 0);
    if (files.some((file) => file.size > 10 * 1024 * 1024)) { setError("Each spreadsheet must be 10 MB or smaller."); return; }
    if (currentBytes + incomingBytes > 20 * 1024 * 1024 || currentBytes + incomingBytes + selectedDocuments.reduce((sum, item) => sum + item.sizeBytes, 0) + selectedHtmlDocuments.reduce((sum, item) => sum + item.sizeBytes, 0) + (selectedEbook?.sizeBytes || 0) + (selectedMhtml?.sizeBytes || 0) + (selectedEmail?.sizeBytes || 0) + (selectedOutlookMsg?.sizeBytes || 0) + (selectedPst?.sizeBytes || 0) + (selectedMbox?.sizeBytes || 0) + selectedImages.reduce((sum, item) => sum + item.sizeBytes, 0) + selectedStructuredData.reduce((sum, item) => sum + item.sizeBytes, 0) + (selectedPresentation?.sizeBytes || 0) + selectedDeveloperFiles.reduce((sum, item) => sum + item.sizeBytes, 0) + (selectedDeveloperProject?.sizeBytes || 0) + (selectedAudio?.sizeBytes || 0) + (selectedVideo?.sizeBytes || 0) > 40 * 1024 * 1024) { setError("Spreadsheets must total 20 MB or less, and all attachments together must total 40 MB or less."); return; }
    Promise.all(files.map((file) => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => typeof reader.result === "string" ? resolve({ dataUrl: reader.result.replace(/^data:[^;]+;base64,/, `data:${String(file.name || "").toLowerCase().endsWith(".ods") ? "application/vnd.oasis.opendocument.spreadsheet" : file.type || "text/csv"};base64,`), fileName: file.name, mimeType: String(file.name || "").toLowerCase().endsWith(".ods") ? "application/vnd.oasis.opendocument.spreadsheet" : file.type, sizeBytes: file.size }) : reject(new Error("Unable to read spreadsheet."));
      reader.onerror = () => reject(new Error("Unable to read spreadsheet."));
      reader.readAsDataURL(file);
    }))).then((loaded) => { setSelectedSpreadsheets((previous) => [...previous, ...loaded]); setError(""); })
      .catch(() => setError("Unable to read one or more spreadsheets. Please try again."));
  }

  function handleSpreadsheetSelection(event) {
    addSpreadsheetFiles(event.target.files);
    event.target.value = "";
  }
  function addStructuredDataFiles(fileList) {
    const files = Array.from(fileList || []).filter((file) => file && /\.(json|xml)$/i.test(file.name || ""));
    if (!files.length) return;
    if (selectedStructuredData.length + files.length > 5) { setError("A maximum of 5 JSON/XML files can be attached to one message."); return; }
    const allowedTypes = new Set(["application/json", "text/xml", "application/xml"]);
    if (files.some((file) => !allowedTypes.has(file.type))) { setError("Choose JSON or XML files with a supported file type."); return; }
    const currentBytes = selectedStructuredData.reduce((sum, item) => sum + item.sizeBytes, 0), incomingBytes = files.reduce((sum, file) => sum + file.size, 0);
    const otherBytes = selectedImages.reduce((sum, item) => sum + item.sizeBytes, 0) + selectedDocuments.reduce((sum, item) => sum + item.sizeBytes, 0) + selectedHtmlDocuments.reduce((sum, item) => sum + item.sizeBytes, 0) + (selectedEbook?.sizeBytes || 0) + selectedSpreadsheets.reduce((sum, item) => sum + item.sizeBytes, 0) + selectedStructuredData.reduce((sum, item) => sum + item.sizeBytes, 0) + (selectedPresentation?.sizeBytes || 0) + selectedDeveloperFiles.reduce((sum, item) => sum + item.sizeBytes, 0) + (selectedDeveloperProject?.sizeBytes || 0) + (selectedAudio?.sizeBytes || 0) + (selectedVideo?.sizeBytes || 0) + (selectedMhtml?.sizeBytes || 0) + (selectedEmail?.sizeBytes || 0) + (selectedOutlookMsg?.sizeBytes || 0) + (selectedPst?.sizeBytes || 0) + (selectedMbox?.sizeBytes || 0);
    if (files.some((file) => file.size > 5 * 1024 * 1024) || currentBytes + incomingBytes > 20 * 1024 * 1024) { setError("Each JSON/XML file must be 5 MB or smaller and all structured data files together must be 10 MB or smaller."); return; }
    if (otherBytes + currentBytes + incomingBytes > 40 * 1024 * 1024) { setError("All attachments together must total 40 MB or less."); return; }
    Promise.all(files.map((file) => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => typeof reader.result === "string" ? resolve({ dataUrl: reader.result, fileName: file.name, mimeType: file.type, sizeBytes: file.size }) : reject(new Error("Unable to read structured data."));
      reader.onerror = () => reject(new Error("Unable to read structured data."));
      reader.readAsDataURL(file);
    }))).then((loaded) => { setSelectedStructuredData((previous) => [...previous, ...loaded]); setError(""); }).catch(() => setError("Unable to read one or more JSON/XML files."));
  }
  function handleStructuredDataSelection(event) { addStructuredDataFiles(event.target.files); event.target.value = ""; }

  function addPresentationFile(fileList) {
    const files = Array.from(fileList || []).filter((file) => file && /\.pptx$/i.test(file.name || ""));
    if (!files.length) return;
    if (files.length > 1 || selectedPresentation) { setError("Attach one PPTX presentation at a time. Remove the current presentation before replacing it."); return; }
    const file = files[0], mimeType = "application/vnd.openxmlformats-officedocument.presentationml.presentation";
    if (file.type && file.type !== mimeType) { setError("Choose a valid PPTX presentation file. Legacy PPT files are not supported yet."); return; }
    const otherBytes = selectedImages.reduce((sum,item)=>sum+item.sizeBytes,0)+selectedDocuments.reduce((sum,item)=>sum+item.sizeBytes,0)+selectedHtmlDocuments.reduce((sum,item)=>sum+item.sizeBytes,0)+(selectedEbook?.sizeBytes||0)+selectedSpreadsheets.reduce((sum,item)=>sum+item.sizeBytes,0)+selectedStructuredData.reduce((sum,item)=>sum+item.sizeBytes,0)+selectedDeveloperFiles.reduce((sum,item)=>sum+item.sizeBytes,0)+(selectedDeveloperProject?.sizeBytes||0)+(selectedAudio?.sizeBytes||0)+(selectedVideo?.sizeBytes||0) + (selectedMhtml?.sizeBytes || 0) + (selectedEmail?.sizeBytes || 0) + (selectedOutlookMsg?.sizeBytes || 0) + (selectedPst?.sizeBytes || 0) + (selectedMbox?.sizeBytes || 0);
    if (file.size > 15*1024*1024) { setError("A presentation must be 15 MB or smaller."); return; }
    if (otherBytes + file.size > 40*1024*1024) { setError("All attachments together must total 40 MB or less."); return; }
    const reader = new FileReader();
    reader.onload = () => { if (typeof reader.result !== "string") { setError("Unable to read presentation."); return; } const dataUrl = reader.result.replace(/^data:[^;]+;base64,/, `data:${mimeType};base64,`); setSelectedPresentation({dataUrl,fileName:file.name,sizeBytes:file.size,mimeType}); setError(""); };
    reader.onerror = () => setError("Unable to read presentation.");
    reader.readAsDataURL(file);
  }
  function handlePresentationSelection(event) { addPresentationFile(event.target.files); event.target.value = ""; }

  function addDeveloperProjectFile(fileList) {
    const files = Array.from(fileList || []).filter((file) => file && /\.(zip|tar|tar\.gz|tgz|gz|rar|7z)$/i.test(file.name || ""));
    if (!files.length) return;
    if (files.length > 1 || selectedDeveloperProject) { setError("Attach one project archive at a time. Remove the current archive before replacing it."); return; }
    const file = files[0];
    const otherBytes = selectedImages.reduce((sum, item) => sum + item.sizeBytes, 0) + selectedDocuments.reduce((sum, item) => sum + item.sizeBytes, 0) + selectedHtmlDocuments.reduce((sum, item) => sum + item.sizeBytes, 0) + (selectedEbook?.sizeBytes || 0) + selectedSpreadsheets.reduce((sum, item) => sum + item.sizeBytes, 0) + selectedStructuredData.reduce((sum, item) => sum + item.sizeBytes, 0) + (selectedPresentation?.sizeBytes || 0) + selectedDeveloperFiles.reduce((sum, item) => sum + item.sizeBytes, 0) + (selectedAudio?.sizeBytes || 0) + (selectedVideo?.sizeBytes || 0) + (selectedMhtml?.sizeBytes || 0) + (selectedEmail?.sizeBytes || 0) + (selectedOutlookMsg?.sizeBytes || 0) + (selectedPst?.sizeBytes || 0) + (selectedMbox?.sizeBytes || 0);
    if (file.size > 15 * 1024 * 1024) { setError("Project archive must be 15 MB or smaller."); return; }
    if (file.size + otherBytes > 40 * 1024 * 1024) { setError("All attachments together must total 40 MB or less."); return; }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") { setError("Unable to read project archive."); return; }
      const lowerName = String(file.name || "").toLowerCase();
      const mimeType = lowerName.endsWith(".zip") ? "application/zip" : lowerName.endsWith(".tar") ? "application/x-tar" : lowerName.endsWith(".rar") ? "application/vnd.rar" : lowerName.endsWith(".7z") ? "application/x-7z-compressed" : "application/gzip";
      const dataUrl = reader.result.replace(/^data:[^;]+;base64,/, `data:${mimeType};base64,`);
      setSelectedDeveloperProject({ dataUrl, fileName: file.name, sizeBytes: file.size });
      setError("");
    };
    reader.onerror = () => setError("Unable to read project archive. Please try again.");
    reader.readAsDataURL(file);
  }

  function handleDeveloperProjectSelection(event) {
    addDeveloperProjectFile(event.target.files);
    event.target.value = "";
  }
  function addDeveloperFiles(fileList) {
    const files = Array.from(fileList || []).filter((file) => file && /\.(js|jsx|mjs|cjs|ts|tsx|py|java|c|h|cpp|hpp|cs|go|rs|php|rb|html|css|scss|vue|svelte|json|xml|yaml|yml|toml|ini|sql|prisma|graphql|sh|bash|ps1|bat|md|mdx|txt|gitignore|dockerignore|editorconfig|npmrc|nvmrc|properties|gradle|kt|swift|dart|ipynb)$/i.test(file.name || "") || /^(Dockerfile|Makefile|Procfile|Gemfile|Rakefile|LICENSE)$/i.test(file.name || ""));
    if (!files.length) return;
    if (selectedDeveloperFiles.length + files.length > 50) { setError("Attach a maximum of 50 developer source files or folder files."); return; }
    const currentBytes = selectedDeveloperFiles.reduce((sum, item) => sum + item.sizeBytes, 0);
    const incomingBytes = files.reduce((sum, file) => sum + file.size, 0);
    if (files.some((file) => file.size > 2 * 1024 * 1024) || currentBytes + incomingBytes > 10 * 1024 * 1024) { setError("Each developer file must be 2 MB or smaller and all developer files together must be 20 MB or smaller."); return; }
    const otherBytes = selectedImages.reduce((sum, item) => sum + item.sizeBytes, 0) + selectedDocuments.reduce((sum, item) => sum + item.sizeBytes, 0) + selectedHtmlDocuments.reduce((sum, item) => sum + item.sizeBytes, 0) + (selectedEbook?.sizeBytes || 0) + selectedSpreadsheets.reduce((sum, item) => sum + item.sizeBytes, 0) + selectedStructuredData.reduce((sum, item) => sum + item.sizeBytes, 0) + (selectedPresentation?.sizeBytes || 0) + (selectedDeveloperProject?.sizeBytes || 0) + (selectedMhtml?.sizeBytes || 0) + (selectedEmail?.sizeBytes || 0) + (selectedOutlookMsg?.sizeBytes || 0) + (selectedPst?.sizeBytes || 0) + (selectedMbox?.sizeBytes || 0);
    if (otherBytes + currentBytes + incomingBytes > 40 * 1024 * 1024) { setError("All attachments together must total 40 MB or less."); return; }
    Promise.all(files.map((file) => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => typeof reader.result === "string" ? resolve({ dataUrl: reader.result.replace(/^data:[^;]+;base64,/, "data:application/octet-stream;base64,"), fileName: file.name, relativePath: file.webkitRelativePath || file.name, sizeBytes: file.size }) : reject(new Error("Unable to read source file."));
      reader.onerror = () => reject(new Error("Unable to read source file."));
      reader.readAsDataURL(file);
    }))).then((loaded) => { setSelectedDeveloperFiles((previous) => [...previous, ...loaded]); setError(""); })
      .catch(() => setError("Unable to read one or more developer files."));
  }

  function handleDeveloperFilesSelection(event) {
    addDeveloperFiles(event.target.files);
    event.target.value = "";
  }

  function addAudioFile(file) {
    if (!file) return;
    const allowedTypes = new Set(["audio/webm", "audio/mp4", "audio/mpeg", "audio/wav", "audio/x-wav", "audio/ogg", "audio/aac", "audio/flac"]);
    const sourceMimeType = String(file.type || "").split(";")[0].toLowerCase();
    if (!allowedTypes.has(sourceMimeType)) { setError("Choose a WEBM, MP4, MP3, WAV, OGG, AAC or FLAC audio file."); return; }
    if (file.size > 10 * 1024 * 1024) { setError("Audio file must be 10 MB or smaller."); return; }
    const otherBytes = selectedImages.reduce((sum, item) => sum + item.sizeBytes, 0) + selectedDocuments.reduce((sum, item) => sum + item.sizeBytes, 0) + selectedHtmlDocuments.reduce((sum, item) => sum + item.sizeBytes, 0) + (selectedEbook?.sizeBytes || 0) + selectedSpreadsheets.reduce((sum, item) => sum + item.sizeBytes, 0) + selectedStructuredData.reduce((sum, item) => sum + item.sizeBytes, 0) + (selectedPresentation?.sizeBytes || 0) + selectedDeveloperFiles.reduce((sum, item) => sum + item.sizeBytes, 0) + (selectedDeveloperProject?.sizeBytes || 0) + (selectedVideo?.sizeBytes || 0) + (selectedMhtml?.sizeBytes || 0) + (selectedEmail?.sizeBytes || 0) + (selectedOutlookMsg?.sizeBytes || 0) + (selectedPst?.sizeBytes || 0) + (selectedMbox?.sizeBytes || 0);
    if (otherBytes + file.size > 40 * 1024 * 1024) { setError("All attachments together must total 40 MB or less."); return; }
    const mimeType = sourceMimeType === "audio/x-wav" ? "audio/wav" : sourceMimeType;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") { setError("Unable to read audio file."); return; }
      const dataUrl = reader.result.replace(/^data:[^;]+;base64,/, `data:${mimeType};base64,`);
      setSelectedAudio({ dataUrl, fileName: file.name || "voice-recording", sizeBytes: file.size, mimeType });
      setError("");
    };
    reader.onerror = () => setError("Unable to read audio file.");
    reader.readAsDataURL(file);
  }

  function handleAudioSelection(event) {
    addAudioFile(event.target.files?.[0]);
    event.target.value = "";
  }

  function addVideoFile(file) {
    if (!file) return;
    const allowedTypes = new Set(["video/mp4", "video/webm", "video/quicktime", "video/x-msvideo", "video/x-matroska"]);
    const mimeType = String(file.type || "").split(";")[0].toLowerCase();
    if (!allowedTypes.has(mimeType)) { setError("Choose an MP4, WEBM, MOV, AVI or MKV video file."); return; }
    if (file.size > 10 * 1024 * 1024) { setError("Video file must be 10 MB or smaller."); return; }
    const otherBytes = selectedImages.reduce((sum, item) => sum + item.sizeBytes, 0) + selectedDocuments.reduce((sum, item) => sum + item.sizeBytes, 0) + selectedHtmlDocuments.reduce((sum, item) => sum + item.sizeBytes, 0) + (selectedEbook?.sizeBytes || 0) + selectedSpreadsheets.reduce((sum, item) => sum + item.sizeBytes, 0) + selectedStructuredData.reduce((sum, item) => sum + item.sizeBytes, 0) + (selectedPresentation?.sizeBytes || 0) + selectedDeveloperFiles.reduce((sum, item) => sum + item.sizeBytes, 0) + (selectedDeveloperProject?.sizeBytes || 0) + (selectedAudio?.sizeBytes || 0) + (selectedMhtml?.sizeBytes || 0) + (selectedEmail?.sizeBytes || 0) + (selectedOutlookMsg?.sizeBytes || 0) + (selectedPst?.sizeBytes || 0) + (selectedMbox?.sizeBytes || 0);
    if (otherBytes + file.size > 40 * 1024 * 1024) { setError("All attachments together must total 40 MB or less."); return; }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") { setError("Unable to read video file."); return; }
      setSelectedVideo({ dataUrl: reader.result, fileName: file.name || "video", sizeBytes: file.size, mimeType });
      setError("");
    };
    reader.onerror = () => setError("Unable to read video file.");
    reader.readAsDataURL(file);
  }

  function handleVideoSelection(event) {
    addVideoFile(event.target.files?.[0]);
    event.target.value = "";
  }


  async function toggleAudioRecording() {
    if (audioRecording) {
      audioRecorderRef.current?.stop?.();
      return;
    }
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Audio recording requires a secure connection (HTTPS or localhost) and a supported browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      const supportedMime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((type) => MediaRecorder.isTypeSupported?.(type));
      const recorder = supportedMime ? new MediaRecorder(stream, { mimeType: supportedMime }) : new MediaRecorder(stream);
      audioStreamRef.current = stream;
      audioRecorderRef.current = recorder;
      audioChunksRef.current = [];
      audioRecordingAccumulatedMsRef.current = 0;
      audioRecordingStartedAtRef.current = Date.now();
      setAudioRecordingElapsed(0);
      setAudioRecordingPaused(false);
      recorder.ondataavailable = (event) => {
        if (event.data?.size) audioChunksRef.current.push(event.data);
        const total = audioChunksRef.current.reduce((sum, chunk) => sum + chunk.size, 0);
        if (total > 10 * 1024 * 1024 && recorder.state === "recording") {
          setVoiceStatus("Recording reached the 10 MB limit and was stopped.");
          recorder.stop();
        }
      };
      recorder.onerror = () => { setError("Audio recording failed. Please try again."); setAudioRecording(false); };
      recorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || "audio/webm" });
        const rawRecordedType = String(blob.type || "audio/webm").split(";")[0].toLowerCase();
        const normalizedType = rawRecordedType;
        const recording = new File([blob], `voice-recording-${Date.now()}.${normalizedType === "audio/mp4" ? "mp4" : normalizedType === "audio/ogg" ? "ogg" : normalizedType === "audio/mpeg" ? "mp3" : "webm"}`, { type: normalizedType });
        if (recording.size) addAudioFile(recording);
        else setError("No audio was captured. Please try again.");
        audioStreamRef.current?.getTracks?.().forEach((track) => track.stop());
        audioStreamRef.current = null;
        audioRecorderRef.current = null;
        audioChunksRef.current = [];
        setAudioRecording(false);
        setAudioRecordingPaused(false);
        audioRecordingStartedAtRef.current = 0;
        audioRecordingAccumulatedMsRef.current = 0;
        setVoiceStatus("Recording ready. Send it to transcribe and analyze.");
      };
      recorder.start(1000);
      setAudioRecording(true);
      setVoiceStatus("Recording audio… select Stop when finished.");
    } catch (recordingError) {
      setError(recordingError?.name === "NotAllowedError" ? "Microphone permission was denied. Allow microphone access in your browser." : "Unable to start audio recording. Check your microphone.");
    }
  }

  async function openCamera() {
    setCameraError("");
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      // Native capture input is a fallback for browsers/devices without live camera APIs.
      cameraInputRef.current?.click();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
      });
      cameraStreamRef.current?.getTracks?.().forEach((track) => track.stop());
      cameraStreamRef.current = stream;
      setCameraOpen(true);
    } catch (cameraAccessError) {
      const reason = cameraAccessError?.name === "NotAllowedError"
        ? "Camera permission was denied. Allow camera access in your browser settings and try again."
        : cameraAccessError?.name === "NotFoundError"
          ? "No camera was found on this device."
          : cameraAccessError?.name === "NotReadableError"
            ? "The camera is busy or being used by another application."
            : "Unable to access the camera. Check browser permissions and try again.";
      // If live camera access is blocked or unavailable, offer the browser's native camera picker.
      if (["NotAllowedError", "NotFoundError", "NotReadableError", "SecurityError"].includes(cameraAccessError?.name)) {
        setCameraOpen(false);
        cameraInputRef.current?.click();
        return;
      }
      setCameraError(reason);
      setCameraOpen(true);
    }
  }

  function closeCamera() {
    cameraStreamRef.current?.getTracks?.().forEach((track) => track.stop());
    cameraStreamRef.current = null;
    if (cameraVideoRef.current) cameraVideoRef.current.srcObject = null;
    setCameraOpen(false);
    setCameraError("");
  }

  function captureCameraPhoto() {
    const video = cameraVideoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setCameraError("Camera is not ready yet. Please wait a moment and try again.");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) {
      setCameraError("Unable to capture a photo from the camera.");
      return;
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) {
        setCameraError("Unable to create the camera image. Please try again.");
        return;
      }
      const photo = new File([blob], `camera-${Date.now()}.jpg`, { type: "image/jpeg" });
      addImageFiles([photo]);
      closeCamera();
    }, "image/jpeg", 0.9);
  }

  function handleImagePaste(event) {
    const pastedImages = Array.from(event.clipboardData?.items || [])
      .filter((item) => item.kind === "file" && item.type.startsWith("image/"))
      .map((item) => item.getAsFile())
      .filter(Boolean);
    if (pastedImages.length) addImageFiles(pastedImages);
  }

  function handleImageDrop(event) {
    event.preventDefault();
    setImageDragActive(false);
    if (!loading) { addImageFiles(event.dataTransfer?.files); addDocumentFiles(event.dataTransfer?.files); addHtmlDocumentFiles(event.dataTransfer?.files); addEbookFile(event.dataTransfer?.files); addMhtmlFile(event.dataTransfer?.files); addEmailFile(event.dataTransfer?.files); addOutlookMsgFile(event.dataTransfer?.files); addPstFile(event.dataTransfer?.files); addMboxFile(event.dataTransfer?.files); addSpreadsheetFiles(event.dataTransfer?.files); addStructuredDataFiles(event.dataTransfer?.files); addPresentationFile(event.dataTransfer?.files); addDeveloperFiles(Array.from(event.dataTransfer?.files || []).filter((file) => !/\.(json|xml|html?|xhtml)$/i.test(file.name || ""))); addDeveloperProjectFile(event.dataTransfer?.files); addAudioFile(Array.from(event.dataTransfer?.files || []).find((file) => file.type?.startsWith("audio/"))); addVideoFile(Array.from(event.dataTransfer?.files || []).find((file) => file.type?.startsWith("video/"))); }
  }

  function handleNewChat() {
    if (loading) return;

    setSelectedProfileId(preferredChatProfileId);
    setConversationId(null);
    setMessages([initialMessage]);
    setInput("");
    setSelectedImages([]);
    setSelectedDocuments([]);
    setSelectedTxt(null);
    setSelectedHtmlDocuments([]);
    setSelectedEbook(null);
    setSelectedMhtml(null);
    setSelectedEmail(null);
    setSelectedOutlookMsg(null);
    setSelectedPst(null);
    setSelectedMbox(null);
    setSelectedSpreadsheets([]);
    setSelectedStructuredData([]);
    setSelectedPresentation(null);
    setSelectedDeveloperProject(null);
    setSelectedDeveloperFiles([]);
    setSelectedAudio(null);
    setSelectedVideo(null);
    setWebsiteUrl("");
    setError("");
    inputRef.current?.focus();
  }

  async function handleDeleteConversation(event, id) {
    event.stopPropagation();

    if (loading) return;

    const confirmed = window.confirm(
      "Delete this conversation and all its messages?",
    );

    if (!confirmed) return;

    const token = getToken();

    try {
      const result = await secureApiRequest(`/ai/conversations/${id}`, {
        method: "DELETE",
        token,
      });
      if (result?.success !== true) {
        throw new Error(result?.message || "Unable to delete conversation.");
      }

      setConversations((previous) => previous.filter((item) => item.id !== id));

      if (conversationId === id) {
        handleNewChat();
      }
    } catch (err) {
      setError(err.message || "Unable to delete conversation.");
    }
  }

  async function handleSendMessage(event) {
    event.preventDefault();

    const message = input.trim();
    const imagesToSend = selectedImages;
    const documentsToSend = selectedDocuments;
    const txtToSend = selectedTxt;
    const markdownToSend = selectedMarkdown;
    const plainTextDocumentToSend = selectedPlainTextDocument;
    const rtfToSend = selectedRtf;
    const odtToSend = selectedOdt;
    const allDocumentsToSend = [...documentsToSend, ...[txtToSend, markdownToSend, plainTextDocumentToSend, rtfToSend, odtToSend].filter(Boolean)];
    const htmlDocumentsToSend = selectedHtmlDocuments;
    const ebookToSend = selectedEbook;
    const mhtmlToSend = selectedMhtml;
    const emailToSend = selectedEmail;
    const outlookMsgToSend = selectedOutlookMsg;
    const pstToSend = selectedPst;
    const mboxToSend = selectedMbox;
    const spreadsheetsToSend = selectedSpreadsheets;
    const structuredDataToSend = selectedStructuredData;
    const presentationToSend = selectedPresentation;
    const developerProjectToSend = selectedDeveloperProject;
    const developerFilesToSend = selectedDeveloperFiles;
    const audioToSend = selectedAudio;
    const videoToSend = selectedVideo;
    const websiteUrlToSend = websiteUrl.trim();
    const storageCandidates = [
      ...imagesToSend.map((item, inputIndex) => ({ ...item, storageDirectory: "images/original", inputField: "images", inputIndex })),
      ...allDocumentsToSend.map((item, inputIndex) => ({
        ...item,
        storageDirectory: "documents/text",
        inputField: "documents",
        inputIndex,
        ...(/\.(rtf|odt)$/i.test(item.fileName || "") ? {
          versionGroupId: item.versionGroupId || globalThis.crypto?.randomUUID?.() || null,
          versionNumber: Number.isSafeInteger(item.versionNumber) && item.versionNumber > 0 ? item.versionNumber : 1,
          parentStorageFileId: item.parentStorageFileId || null,
        } : {}),
      })),
      ...htmlDocumentsToSend.map((item, inputIndex) => ({ ...item, storageDirectory: "documents/text", inputField: "htmlDocuments", inputIndex })),
      ...[["ebook", ebookToSend], ["mhtml", mhtmlToSend], ["email", emailToSend], ["outlookMsg", outlookMsgToSend], ["pst", pstToSend], ["mbox", mboxToSend]].filter(([, item]) => Boolean(item)).map(([inputField, item]) => ({ ...item, storageDirectory: "documents/text", inputField })),
      ...spreadsheetsToSend.map((item, inputIndex) => ({
        ...item,
        storageDirectory: "documents/spreadsheets",
        inputField: "spreadsheets",
        inputIndex,
        versionGroupId: item.versionGroupId || globalThis.crypto?.randomUUID?.() || null,
        versionNumber: Number.isSafeInteger(item.versionNumber) && item.versionNumber > 0 ? item.versionNumber : 1,
        parentStorageFileId: item.parentStorageFileId || null,
      })),
      ...structuredDataToSend.map((item, inputIndex) => ({ ...item, storageDirectory: "documents/text", inputField: "structuredData", inputIndex })),
      ...[presentationToSend].filter(Boolean).map((item) => ({ ...item, storageDirectory: "documents/presentations", inputField: "presentation" })),
      ...[developerProjectToSend].filter(Boolean).map((item) => ({ ...item, storageDirectory: "archives", inputField: "developerProjects", inputIndex: 0 })),
      ...developerFilesToSend.map((item, inputIndex) => ({ ...item, storageDirectory: "developer-files", inputField: "developerFiles", inputIndex })),
      ...[audioToSend].filter(Boolean).map((item) => ({ ...item, storageDirectory: "audio/original", inputField: "audio" })),
      ...[videoToSend].filter(Boolean).map((item) => ({ ...item, storageDirectory: "videos/original", inputField: "video" })),
    ];
    if ((!message && imagesToSend.length === 0 && documentsToSend.length === 0 && !txtToSend && !markdownToSend && !plainTextDocumentToSend && !rtfToSend && !odtToSend && htmlDocumentsToSend.length === 0 && !ebookToSend && !mhtmlToSend && !emailToSend && !outlookMsgToSend && !pstToSend && !mboxToSend && spreadsheetsToSend.length === 0 && structuredDataToSend.length === 0 && !presentationToSend && !developerProjectToSend && developerFilesToSend.length === 0 && !audioToSend && !videoToSend && !websiteUrlToSend) || loading || audioRecording) return;

    const token = getToken();
    setInput("");
    setSelectedImages([]);
    setSelectedDocuments([]);
    setSelectedTxt(null);
    setSelectedMarkdown(null);
    setSelectedPlainTextDocument(null);
    setSelectedRtf(null);
    setSelectedOdt(null);
    setSelectedHtmlDocuments([]);
    setSelectedEbook(null);
    setSelectedMhtml(null);
    setSelectedEmail(null);
    setSelectedOutlookMsg(null);
    setSelectedPst(null);
    setSelectedMbox(null);
    setSelectedSpreadsheets([]);
    setSelectedStructuredData([]);
    setSelectedPresentation(null);
    setSelectedDeveloperProject(null);
    setSelectedDeveloperFiles([]);
    setSelectedAudio(null);
    setSelectedVideo(null);
    setWebsiteUrl("");
    setError("");
    setApiErrorDetails(null);
    const outgoingMessageId = globalThis.crypto?.randomUUID?.() || `chat-message-${Date.now()}`;
    setMessages((previous) => [...previous, { id: outgoingMessageId, idempotencyKey: outgoingMessageId, processingStatus: "pending", storageAttachments: [], role: "user", content: [message, imagesToSend.length ? `[Images attached: ${imagesToSend.map((item) => item.fileName).join(", ")}]` : "", allDocumentsToSend.length ? `[Documents attached: ${allDocumentsToSend.map((item) => item.fileName).join(", ")}]` : "", htmlDocumentsToSend.length ? `[HTML documents attached: ${htmlDocumentsToSend.map((item) => item.fileName).join(", ")}]` : "", ebookToSend ? `[eBook attached: ${ebookToSend.fileName}]` : "", mhtmlToSend ? `[MHTML web archive attached: ${mhtmlToSend.fileName}]` : "", emailToSend ? `[Email attached: ${emailToSend.fileName}]` : "", outlookMsgToSend ? `[Outlook MSG attached: ${outlookMsgToSend.fileName}]` : "", pstToSend ? `[Outlook PST mailbox attached: ${pstToSend.fileName}]` : "", mboxToSend ? `[MBOX mailbox attached: ${mboxToSend.fileName}]` : "", spreadsheetsToSend.length ? `[Spreadsheets attached: ${spreadsheetsToSend.map((item) => item.fileName).join(", ")}]` : "", structuredDataToSend.length ? `[Structured data attached: ${structuredDataToSend.map((item) => item.fileName).join(", ")}]` : "", presentationToSend ? `[Presentation attached: ${presentationToSend.fileName}]` : "", developerProjectToSend ? `[Developer project attached: ${developerProjectToSend.fileName}]` : "", developerFilesToSend.length ? `[Developer source files attached: ${developerFilesToSend.map((item) => item.fileName).join(", ")}]` : "", audioToSend ? `[Audio attached: ${audioToSend.fileName}]` : "", videoToSend ? `[Video attached: ${videoToSend.fileName}]` : "", websiteUrlToSend ? `[Website URL: ${websiteUrlToSend}]` : ""].filter(Boolean).join("\n"), imagePreviews: imagesToSend.map((image) => image.dataUrl), hasAttachments: Boolean(imagesToSend.length || allDocumentsToSend.length || htmlDocumentsToSend.length || ebookToSend || mhtmlToSend || emailToSend || outlookMsgToSend || pstToSend || mboxToSend || spreadsheetsToSend.length || structuredDataToSend.length || presentationToSend || developerProjectToSend || developerFilesToSend.length || audioToSend || videoToSend || websiteUrlToSend), attachmentNames: [...storageCandidates.map((item) => item.fileName), ...(websiteUrlToSend ? [websiteUrlToSend] : [])].filter(Boolean), markdownAttachment: markdownToSend ? { fileName: markdownToSend.fileName, textContent: markdownToSend.textContent } : null }]);
    setLoading(true);
    setAiProgress(null);
    setStorageUploadProgress(storageCandidates.length ? { completedBytes: 0, totalBytes: 0, fileName: "Preparing attachments" } : null);
    let progressPollTimer = null;
    let progressPollInFlight = false;

    try {
      let storedAttachments = [];
      let serverStorageAttachments = [];
      if (storageCandidates.length) {
        try {
          storedAttachments = await persistChatAttachmentsToLocalStorage(storageCandidates);
        } catch (localStorageError) {
          console.warn("Optional browser-local Storage copy was skipped; continuing with configured server Storage or the existing Chat attachment path.", localStorageError);
        }
        storageUploadControllerRef.current = new AbortController();
        try {
          serverStorageAttachments = await uploadChatAttachmentsToServerStorage(storageCandidates, {
            token,
            signal: storageUploadControllerRef.current.signal,
            onProgress: (progress) => setStorageUploadProgress(progress),
          });
        } catch (storageUploadError) {
          if (storageUploadError?.name === "AbortError") {
            setStorageUploadProgress(null);
            throw storageUploadError;
          }
          console.warn("Chat attachment server storage upload failed; preserving the existing attachment request path.", storageUploadError);
          setStorageUploadProgress({ error: storageUploadError.message || "Server Storage upload failed." });
        } finally {
          storageUploadControllerRef.current = null;
        }
        if (storedAttachments.length || serverStorageAttachments.length) {
          setMessages((previous) => previous.map((item) => item.id === outgoingMessageId
            ? { ...item, storageAttachments: storedAttachments, serverStorageAttachments, hasAttachments: Boolean(item.hasAttachments || serverStorageAttachments.length), attachmentNames: [...new Set([...(item.attachmentNames || []), ...serverStorageAttachments.map((attachment) => attachment.fileName).filter(Boolean)])] }
            : item));
        }
      }
      let activeConversationId = conversationId;

      if (!activeConversationId) {
        try {
          activeConversationId = await createConversation(token, selectedProfileId);
        } catch (historyError) {
          // Do not return a successful AI response that cannot be linked to saved chat history.
          throw new Error(`Unable to save this conversation before sending the message: ${historyError?.message || "Chat history is unavailable."}`);
        }
      }

      const progressId = globalThis.crypto?.randomUUID?.();
      if (progressId) {
        setAiProgress({ progress: 3, stage: "Starting AI request" });
        const pollProgress = async () => {
          if (progressPollInFlight) return;
          progressPollInFlight = true;
          try {
            const progressResult = await secureApiRequest(`/ai/progress/${progressId}`, { token });
            if (progressResult?.success === true && progressResult.data) {
              setAiProgress(progressResult.data);
            }
          } catch { /* polling is best-effort; the chat response remains authoritative */ }
          finally { progressPollInFlight = false; }
        };
        // Let /ai/chat register the progress record before the first poll.
        progressPollTimer = window.setInterval(pollProgress, 900);
      }

      const result = await secureApiRequest("/ai/chat", {
        method: "POST",
        token,
        body: {
          message,
          idempotencyKey: outgoingMessageId,
          storageAttachments: serverStorageAttachments.length ? serverStorageAttachments : undefined,
          images: serverStorageAttachments.length ? undefined : imagesToSend.length ? imagesToSend.map(({ dataUrl, fileName }) => ({ dataUrl, fileName })) : undefined,
          documents: serverStorageAttachments.length ? undefined : allDocumentsToSend.length ? allDocumentsToSend.map(({ dataUrl, fileName }) => ({ dataUrl, fileName })) : undefined,
          htmlDocuments: serverStorageAttachments.length ? undefined : htmlDocumentsToSend.length ? htmlDocumentsToSend.map(({ dataUrl, fileName }) => ({ dataUrl, fileName })) : undefined,
          ebook: serverStorageAttachments.length ? undefined : ebookToSend ? { dataUrl: ebookToSend.dataUrl, fileName: ebookToSend.fileName } : undefined,
          mhtml: serverStorageAttachments.length ? undefined : mhtmlToSend ? { dataUrl: mhtmlToSend.dataUrl, fileName: mhtmlToSend.fileName } : undefined,
          email: serverStorageAttachments.length ? undefined : emailToSend ? { dataUrl: emailToSend.dataUrl, fileName: emailToSend.fileName } : undefined,
          outlookMsg: serverStorageAttachments.length ? undefined : outlookMsgToSend ? { dataUrl: outlookMsgToSend.dataUrl, fileName: outlookMsgToSend.fileName } : undefined,
          pst: serverStorageAttachments.length ? undefined : pstToSend ? { dataUrl: pstToSend.dataUrl, fileName: pstToSend.fileName } : undefined,
          mbox: serverStorageAttachments.length ? undefined : mboxToSend ? { dataUrl: mboxToSend.dataUrl, fileName: mboxToSend.fileName } : undefined,
          spreadsheets: serverStorageAttachments.length ? undefined : spreadsheetsToSend.length ? spreadsheetsToSend.map(({ dataUrl, fileName }) => ({ dataUrl, fileName })) : undefined,
          structuredData: serverStorageAttachments.length ? undefined : structuredDataToSend.length ? structuredDataToSend.map(({ dataUrl, fileName }) => ({ dataUrl, fileName })) : undefined,
          presentation: serverStorageAttachments.length ? undefined : presentationToSend ? { dataUrl: presentationToSend.dataUrl, fileName: presentationToSend.fileName } : undefined,
          developerProjects: serverStorageAttachments.length ? undefined : developerProjectToSend ? [{ dataUrl: developerProjectToSend.dataUrl, fileName: developerProjectToSend.fileName }] : undefined,
          developerFiles: serverStorageAttachments.length ? undefined : developerFilesToSend.length ? developerFilesToSend.map(({ dataUrl, fileName }) => ({ dataUrl, fileName })) : undefined,
          audio: serverStorageAttachments.length ? undefined : audioToSend ? { dataUrl: audioToSend.dataUrl, fileName: audioToSend.fileName } : undefined,
          video: serverStorageAttachments.length ? undefined : videoToSend ? { dataUrl: videoToSend.dataUrl, fileName: videoToSend.fileName } : undefined,
          websiteUrl: websiteUrlToSend || undefined,
          conversationId: activeConversationId || undefined,
          profileId: selectedProfileId ? Number(selectedProfileId) : undefined,
          responseLanguage,
          conversationMessages: messages
            .filter((item) => (item.role === "user" || item.role === "assistant") && typeof item.content === "string" && item.content.trim() && item.content !== initialMessage.content)
            .slice(-20)
            .map(({ role, content }) => ({ role, content })),
          progressId,
        },
      });
      if (result?.success !== true) {
        throw new Error(result?.message || "Unable to generate an AI response.");
      }

      const reply = result?.data?.reply;
      if (typeof reply !== "string" || !reply.trim()) {
        throw new Error("The AI provider returned an empty response.");
      }

      setMessages((previous) => [
        ...previous.map((item) => item.id === outgoingMessageId ? { ...item, processingStatus: "completed", processingError: null, serverMessageId: result.userMessageId ?? item.serverMessageId } : item),
        {
          role: "assistant",
          content: reply.trim(),
          knowledgeSources: Array.isArray(result.data.knowledgeSources) ? result.data.knowledgeSources : [],
          generatedFiles: Array.isArray(result.data.generatedFiles) ? result.data.generatedFiles : [],
        },
      ]);

      if (activeConversationId) await loadConversations();
    } catch (err) {
      setMessages((previous) => previous.map((item) => item.id === outgoingMessageId ? { ...item, processingStatus: "failed", processingError: err.message || "AI request failed." } : item));
      if (imagesToSend.length) setSelectedImages(imagesToSend);
      if (documentsToSend.length) setSelectedDocuments(documentsToSend);
      if (txtToSend) setSelectedTxt(txtToSend);
      if (markdownToSend) setSelectedMarkdown(markdownToSend);
      if (rtfToSend) setSelectedRtf(rtfToSend);
      if (odtToSend) setSelectedOdt(odtToSend);
      if (htmlDocumentsToSend.length) setSelectedHtmlDocuments(htmlDocumentsToSend);
      if (ebookToSend) setSelectedEbook(ebookToSend);
      if (mhtmlToSend) setSelectedMhtml(mhtmlToSend);
      if (emailToSend) setSelectedEmail(emailToSend);
      if (outlookMsgToSend) setSelectedOutlookMsg(outlookMsgToSend);
      if (pstToSend) setSelectedPst(pstToSend);
      if (mboxToSend) setSelectedMbox(mboxToSend);
      if (spreadsheetsToSend.length) setSelectedSpreadsheets(spreadsheetsToSend);
      if (structuredDataToSend.length) setSelectedStructuredData(structuredDataToSend);
      if (presentationToSend) setSelectedPresentation(presentationToSend);
      if (developerProjectToSend) setSelectedDeveloperProject(developerProjectToSend);
      if (developerFilesToSend.length) setSelectedDeveloperFiles(developerFilesToSend);
      if (audioToSend) setSelectedAudio(audioToSend);
      if (videoToSend) setSelectedVideo(videoToSend);
      if (websiteUrlToSend) setWebsiteUrl(websiteUrlToSend);
      // Diagnostic log for failed chat requests. Never log prompts, tokens, encrypted
      // payloads, or attachment contents.
      console.error("[Aether Chat UI] Request failed", {
        route: "POST /api/ai/chat",
        statusCode: Number(err?.status) || null,
        errorCode: err?.code || err?.data?.code || "CHAT_REQUEST_FAILED",
        errorName: String(err?.name || "Error").slice(0, 100),
        errorMessage: String(err?.message || "Chat request failed.").slice(0, 500),
        requestId: err?.data?.requestId || null,
      });
      setApiErrorDetails({ status: err?.status, code: err?.code || err?.data?.code || null, name: err?.name });
      setError(err.message || "Unable to connect to the AI server. Please try again.");
    } finally {
      if (progressPollTimer) window.clearInterval(progressPollTimer);
      setAiProgress(null);
      setStorageUploadProgress(null);
      setLoading(false);
      inputRef.current?.focus();
    }
  }

  async function copyChatMessage(content) {
    try {
      await navigator.clipboard.writeText(String(content || ""));
      setVoiceStatus("Message copied to clipboard.");
    } catch {
      setError("Clipboard access was blocked by the browser.");
    }
  }

  async function shareChatMessage(content) {
    const text = String(content || "");
    try {
      if (navigator.share) await navigator.share({ title: "AI Assistant message", text });
      else {
        await navigator.clipboard.writeText(text);
        setVoiceStatus("Sharing is unavailable; message copied instead.");
      }
    } catch (shareError) {
      if (shareError?.name !== "AbortError") setError("Unable to share this message.");
    }
  }

  function canRetryChatMessage(messageIndex) {
    const message = messages[messageIndex];
    const hasRestorableStorageAttachments = Array.isArray(message?.serverStorageAttachments) && message.serverStorageAttachments.length > 0;
    return Boolean(message && message.role === "user" && (!message.hasAttachments || hasRestorableStorageAttachments) && (String(message.content || "").trim() || hasRestorableStorageAttachments));
  }

  function requestAttachmentPreviewFullscreen() {
    if (typeof document === "undefined" || document.fullscreenElement || typeof document.documentElement?.requestFullscreen !== "function") return;
    document.documentElement.requestFullscreen().then(() => {
      attachmentPreviewFullscreenRef.current = true;
    }).catch(() => {
      // Browser policy or device support may prevent native fullscreen; the full-viewport preview remains available.
    });
  }

  function openAttachmentPreview(preview) {
    requestAttachmentPreviewFullscreen();
    setSelectedAttachmentPreview(preview);
  }

  function closeSelectedAttachmentPreview() {
    attachmentPreviewRequestRef.current += 1;
    versionActionRequestRef.current += 1;
    setVersionComparison(null);
    setVersionCompareAnchor(null);
    if (attachmentPreviewBusyIdRef.current) {
      const busyId = attachmentPreviewBusyIdRef.current;
      attachmentPreviewBusyIdRef.current = "";
      setStorageFileBusy((current) => current === busyId ? "" : current);
    }
    if (versionActionBusyIdRef.current) {
      const busyId = versionActionBusyIdRef.current;
      versionActionBusyIdRef.current = "";
      setStorageFileBusy((current) => current === busyId ? "" : current);
    }
    // The selected-preview effect owns object URL cleanup after this state change commits.
    setSelectedAttachmentPreview(null);
    if (attachmentPreviewFullscreenRef.current && document.fullscreenElement && typeof document.exitFullscreen === "function") {
      attachmentPreviewFullscreenRef.current = false;
      document.exitFullscreen().catch(() => {});
    }
  }

  async function restoreStoredFileVersion(version) {
    if (!version?.id || !selectedAttachmentPreview?.versionGroupId || storageFileBusy) return;
    const requestId = ++versionActionRequestRef.current;
    const previewAtStart = selectedAttachmentPreview;
    versionActionBusyIdRef.current = version.id;
    setStorageFileBusy(version.id);
    try {
      const token = getToken();
      const result = await secureApiBlobRequest(`/storage/user/files/${encodeURIComponent(version.id)}/content`, { token });
      if (requestId !== versionActionRequestRef.current) return;
      const reader = new FileReader();
      const dataUrl = await new Promise((resolve, reject) => {
        reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Unable to prepare the restored document."));
        reader.onerror = () => reject(new Error("Unable to prepare the restored document."));
        reader.readAsDataURL(result.blob);
      });
      if (requestId !== versionActionRequestRef.current) return;
      const versions = previewAtStart.availableVersions || [];
      const latest = versions.reduce((current, item) => (Number(item.versionNumber) || 1) > (Number(current?.versionNumber) || 0) ? item : current, null);
      const fileName = version.fileName || previewAtStart.fileName || "restored-document";
      const versionMimeType = String(version.mimeType || "").split(";")[0].trim().toLowerCase();
      const responseMimeType = String(result.contentType || "").split(";")[0].trim().toLowerCase();
      const previewMimeType = String(previewAtStart.mimeType || "").split(";")[0].trim().toLowerCase();
      const isGenericMimeType = (value) => !value || ["application/octet-stream", "binary/octet-stream", "application/unknown"].includes(value);
      const restoredMimeType = [versionMimeType, responseMimeType, previewMimeType].find((value) => !isGenericMimeType(value)) || "application/octet-stream";
      const isSpreadsheet = /\.(xlsx|ods)$/i.test(fileName)
        || /spreadsheet|ms-excel|opendocument\.spreadsheet/.test(restoredMimeType);
      const isRtf = /\.rtf$/i.test(fileName) || /application\/(rtf|x-rtf)/.test(restoredMimeType);
      const restoredTextContent = isRtf ? decodeRtf(await result.blob.text()) : "";
      if (requestId !== versionActionRequestRef.current) return;
      const nextVersion = {
        fileName,
        mimeType: restoredMimeType,
        sizeBytes: result.blob.size,
        dataUrl,
        textContent: restoredTextContent,
        storageDirectory: isSpreadsheet ? "documents/spreadsheets" : "documents/text",
        versionGroupId: previewAtStart.versionGroupId,
        versionNumber: Math.max(0, ...versions.map((item) => Number(item.versionNumber) || 1)) + 1,
        parentStorageFileId: latest?.id || previewAtStart.storageReference?.id || null,
        storageReference: previewAtStart.storageReference || latest || null,
        availableVersions: versions,
        restoredFromVersionId: version.id,
      };
      if (isSpreadsheet) setSelectedSpreadsheets((current) => [...current.filter((item) => item.fileName !== fileName), nextVersion]);
      else if (isRtf) setSelectedRtf(nextVersion);
      else setSelectedOdt(nextVersion);
      setSelectedAttachmentPreview(nextVersion);
      setVoiceStatus(`Version ${Number(version.versionNumber) || 1} queued as v${nextVersion.versionNumber}. Send the chat message to save it to Storage.`);
    } catch (error) {
      if (requestId === versionActionRequestRef.current) setError(error?.message || "Unable to restore this document version.");
    } finally {
      if (requestId === versionActionRequestRef.current) {
        versionActionBusyIdRef.current = "";
        setStorageFileBusy("");
      }
    }
  }

  async function selectVersionForComparison(version) {
    if (!version?.id || storageFileBusy) return;
    if (!versionCompareAnchor) {
      setVersionCompareAnchor(version);
      setVoiceStatus(`Version v${Number(version.versionNumber) || 1} selected. Select another version to compare.`);
      return;
    }
    if (versionCompareAnchor.id === version.id) {
      setVersionCompareAnchor(null);
      setVoiceStatus("Version comparison selection cleared.");
      return;
    }
    const requestId = ++versionActionRequestRef.current;
    versionActionBusyIdRef.current = "version-comparison";
    setStorageFileBusy("version-comparison");
    try {
      const token = getToken();
      const [leftResult, rightResult] = await Promise.all([
        secureApiBlobRequest(`/storage/user/files/${encodeURIComponent(versionCompareAnchor.id)}/content`, { token }),
        secureApiBlobRequest(`/storage/user/files/${encodeURIComponent(version.id)}/content`, { token }),
      ]);
      if (requestId !== versionActionRequestRef.current) return;
      const toDataUrl = (blob) => new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Unable to read version content."));
        reader.onerror = () => reject(new Error("Unable to read version content."));
        reader.readAsDataURL(blob);
      });
      const [leftDataUrl, rightDataUrl] = await Promise.all([toDataUrl(leftResult.blob), toDataUrl(rightResult.blob)]);
      if (requestId !== versionActionRequestRef.current) return;
      setVersionComparison({
        left: { ...versionCompareAnchor, dataUrl: leftDataUrl },
        right: { ...version, dataUrl: rightDataUrl },
      });
      setVersionCompareAnchor(null);
      setVoiceStatus("");
    } catch (compareError) {
      if (requestId === versionActionRequestRef.current) setError(compareError?.message || "Unable to load versions for comparison.");
    } finally {
      if (requestId === versionActionRequestRef.current) {
        versionActionBusyIdRef.current = "";
        setStorageFileBusy("");
      }
    }
  }

  async function openServerStorageAttachment(attachment, mode = "preview") {
    if (!attachment?.id || storageFileBusy) return;
    const isPreviewRequest = mode === "preview";
    if (isPreviewRequest) requestAttachmentPreviewFullscreen();
    const requestId = isPreviewRequest ? ++attachmentPreviewRequestRef.current : null;
    if (isPreviewRequest) versionActionRequestRef.current += 1;
    if (isPreviewRequest) attachmentPreviewBusyIdRef.current = attachment.id;
    setStorageFileBusy(attachment.id);
    try {
      const token = getToken();
      const endpoint = `/storage/user/files/${encodeURIComponent(attachment.id)}/content${mode === "download" ? "?download=true" : ""}`;
      const result = await secureApiBlobRequest(endpoint, { token });
      if (isPreviewRequest && requestId !== attachmentPreviewRequestRef.current) return;
      const attachmentMimeType = String(attachment.mimeType || "").split(";")[0].trim().toLowerCase();
      const responseMimeType = String(result.contentType || "").split(";")[0].trim().toLowerCase();
      const isGenericMimeType = (value) => !value || ["application/octet-stream", "binary/octet-stream", "application/unknown"].includes(value);
      const mimeType = (isGenericMimeType(attachmentMimeType) ? responseMimeType || attachmentMimeType : attachmentMimeType) || "application/octet-stream";
      const textPreview = mode === "preview" && (mimeType.startsWith("text/") || /json|xml|javascript|sql|yaml/.test(mimeType) || /\.(json|xml|ya?ml|sql|md|txt|log|js|jsx|ts|tsx|py|java|c|cpp|html|css|eml)$/i.test(attachment.fileName || ""));
      if (mode === "download") {
        const url = URL.createObjectURL(result.blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = attachment.fileName || "attachment";
        anchor.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      } else if (/\.(rtf|odt)$/i.test(attachment.fileName || "")) {
        const reader = new FileReader();
        const dataUrl = await new Promise((resolve, reject) => {
          reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Unable to prepare the rich document preview."));
          reader.onerror = () => reject(new Error("Unable to prepare the rich document preview."));
          reader.readAsDataURL(result.blob);
        });
        if (isPreviewRequest && requestId !== attachmentPreviewRequestRef.current) return;
        const rawText = /\.rtf$/i.test(attachment.fileName || "") ? await result.blob.text() : "";
        const textContent = rawText ? decodeRtf(rawText) : "";
        if (isPreviewRequest && requestId !== attachmentPreviewRequestRef.current) return;
        let availableVersions = [attachment];
        let resolvedVersionGroupId = attachment.versionGroupId || null;
        try {
          const history = await secureApiRequest(
            "/storage/user/files/" + encodeURIComponent(attachment.id) + "/versions?category=document",
            { token },
          );
          if (isPreviewRequest && requestId !== attachmentPreviewRequestRef.current) return;
          const storedVersions = history?.success === true && Array.isArray(history.data?.versions)
            ? history.data.versions.map((item) => ({
              ...item,
              fileName: item.fileName || item.name || attachment.fileName || "document",
              sizeBytes: Number(item.size) || 0,
            }))
            : [];
          resolvedVersionGroupId = history?.data?.versionGroupId || resolvedVersionGroupId;
          availableVersions = Array.from(
            new Map([...storedVersions, attachment].filter((item) => item?.id).map((item) => [item.id, item])).values(),
          ).sort((left, right) => (Number(left.versionNumber) || 1) - (Number(right.versionNumber) || 1));
        } catch {
          // Keep the document preview usable when optional version history is unavailable.
        }
        if (isPreviewRequest && requestId !== attachmentPreviewRequestRef.current) return;
        setSelectedAttachmentPreview((previous) => {
          return {
            fileName: attachment.fileName,
            mimeType,
            sizeBytes: Number(attachment.size) || result.blob.size,
            dataUrl,
            textContent,
            storageReference: attachment,
            versionGroupId: resolvedVersionGroupId,
            versionNumber: attachment.versionNumber || 1,
            parentStorageFileId: attachment.id,
            availableVersions,
          };
        });
      } else if (/\.(xlsx|ods)$/i.test(attachment.fileName || "") || /spreadsheet/.test(mimeType)) {
        const reader = new FileReader();
        const dataUrl = await new Promise((resolve, reject) => {
          reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Unable to prepare the spreadsheet preview."));
          reader.onerror = () => reject(new Error("Unable to prepare the spreadsheet preview."));
          reader.readAsDataURL(result.blob);
        });
        if (isPreviewRequest && requestId !== attachmentPreviewRequestRef.current) return;
        let availableVersions = [attachment];
        let resolvedVersionGroupId = attachment.versionGroupId || null;
        try {
          const history = await secureApiRequest(
            `/storage/user/files/${encodeURIComponent(attachment.id)}/versions`,
            { token },
          );
          const storedVersions = history?.success === true && Array.isArray(history.data?.versions)
            ? history.data.versions.map((item) => ({ ...item, fileName: item.fileName || item.name || "spreadsheet" }))
            : [];
          resolvedVersionGroupId = history?.data?.versionGroupId || resolvedVersionGroupId;
          availableVersions = Array.from(
            new Map([...storedVersions, attachment].filter((item) => item?.id).map((item) => [item.id, item])).values(),
          ).sort((left, right) =>
            (Number(left.versionNumber) || 1) - (Number(right.versionNumber) || 1),
          );
        } catch {
          // Keep the current file preview usable if the optional version-history request fails.
        }
        if (isPreviewRequest && requestId !== attachmentPreviewRequestRef.current) return;
        setSelectedAttachmentPreview((previous) => {
          return {
            fileName: attachment.fileName, mimeType, sizeBytes: Number(attachment.size) || result.blob.size, dataUrl,
            storageReference: attachment,
            versionGroupId: resolvedVersionGroupId,
            versionNumber: attachment.versionNumber || (availableVersions.find((version) => version.id === attachment.id)?.versionNumber) || 1,
            parentStorageFileId: attachment.id,
            availableVersions,
          };
        });
      } else if (textPreview) {
        const textContent = await result.blob.text();
        if (isPreviewRequest && requestId !== attachmentPreviewRequestRef.current) return;
        setSelectedAttachmentPreview((previous) => {
          return { fileName: attachment.fileName, mimeType, sizeBytes: attachment.size, textContent };
        });
      } else {
        const url = URL.createObjectURL(result.blob);
        setSelectedAttachmentPreview((previous) => {
          return { fileName: attachment.fileName, mimeType, sizeBytes: attachment.size, dataUrl: url, objectUrl: true };
        });
      }
    } catch (fileError) {
      if (!isPreviewRequest || requestId === attachmentPreviewRequestRef.current) {
        setError(fileError.message || "Unable to fetch this attachment from Server Storage.");
      }
    } finally {
      if (!isPreviewRequest || requestId === attachmentPreviewRequestRef.current) {
        if (isPreviewRequest) attachmentPreviewBusyIdRef.current = "";
        setStorageFileBusy("");
      }
    }
  }

  async function retryChatMessage(messageIndex) {
    if (loading) return;
    const userMessage = messages[messageIndex];
    if (!userMessage || userMessage.role !== "user") return;
    const userIndex = messageIndex;
    const storageReferences = Array.isArray(userMessage.serverStorageAttachments) ? userMessage.serverStorageAttachments : [];
    if (userMessage.hasAttachments && storageReferences.length === 0) {
      setError("This message has no retained Server Storage references, so it cannot be retried.");
      return;
    }
    const requestText = String(userMessage.content || "").trim();
    if (!requestText) return;
    setLoading(true);
    setError("");
    setApiErrorDetails(null);
    try {
      const token = getToken();
      const result = await secureApiRequest("/ai/chat", {
        method: "POST",
        token,
        body: {
          message: requestText,
          idempotencyKey: userMessage.idempotencyKey || String(userMessage.id),
          retryOfMessageId: userMessage.serverMessageId ? Number(userMessage.serverMessageId) : undefined,
          retryAttempt: true,
          storageAttachments: storageReferences.length ? storageReferences : undefined,
          conversationId: conversationId || undefined,
          profileId: selectedProfileId ? Number(selectedProfileId) : undefined,
          responseLanguage,
          conversationMessages: messages.slice(0, userIndex)
            .filter((item) => (item.role === "user" || item.role === "assistant") && typeof item.content === "string" && item.content.trim() && item.content !== initialMessage.content)
            .slice(-20)
            .map(({ role, content }) => ({ role, content })),
        },
      });
      const reply = result?.data?.reply;
      if (result?.success !== true || typeof reply !== "string" || !reply.trim()) {
        throw new Error(result?.message || "Unable to regenerate the AI response.");
      }
      setMessages((previous) => result.duplicate
        ? previous.map((item) => item.id === userMessage.id ? { ...item, processingStatus: "completed", processingError: null } : item)
        : [...previous.map((item) => item.id === userMessage.id ? { ...item, processingStatus: "completed", processingError: null } : item), {
        role: "assistant",
        content: reply.trim(),
        knowledgeSources: Array.isArray(result.data.knowledgeSources) ? result.data.knowledgeSources : [],
        generatedFiles: Array.isArray(result.data.generatedFiles) ? result.data.generatedFiles : [],
      }]);
    } catch (retryError) {
      setMessages((previous) => previous.map((item) => item.id === userMessage.id ? { ...item, processingStatus: "failed", processingError: retryError.message || "Unable to retry this message." } : item));
      setApiErrorDetails({ status: retryError?.status, code: retryError?.code, name: retryError?.name });
      setError(retryError.message || "Unable to retry this message.");
    } finally {
      setLoading(false);
    }
  }

  const loggedIn = Boolean(sessionStorage.getItem("user"));
  const currentUser = (() => {
    try {
      return JSON.parse(sessionStorage.getItem("user") || "null");
    } catch {
      return null;
    }
  })();
  const isMasterAdmin = Boolean(currentUser?.isMasterAdmin);

  const selectedProfile = profiles.find(
    (profile) => String(profile.id) === selectedProfileId,
  );
  const selectedAttachmentCount =
    selectedImages.length + selectedDocuments.length + selectedHtmlDocuments.length +
    selectedSpreadsheets.length + selectedStructuredData.length + selectedDeveloperFiles.length +
    [selectedTxt, selectedMarkdown, selectedPlainTextDocument, selectedRtf, selectedOdt,
      selectedEbook, selectedMhtml, selectedEmail, selectedOutlookMsg, selectedPst,
      selectedMbox, selectedPresentation, selectedDeveloperProject, selectedAudio, selectedVideo]
      .filter(Boolean).length;

  return (
    <div data-experience="aether-ai" className="aether-ai-shell chat-shell chat-workspace relative flex h-[100dvh] min-h-0 w-full min-w-0 overflow-hidden" data-design-template={settings.designTemplate} data-user-dashboard-design={settings.userDashboardDesign || "cards"} style={{ "--chat-primary": settings.primary, "--chat-accent": settings.accent, "--chat-background": settings.background, "--chat-card": settings.card || "var(--card)", "--chat-border": settings.border || "var(--border)" }}>
      {/* Sidebar */}
      <aside
        className={`chat-sidebar aether-sidebar-3d aether-sidebar-layout absolute inset-y-0 left-0 z-40 min-h-0 shrink-0 flex-col border-r border-gray-800 shadow-none transition-[width,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${sidebarOpen ? "aether-sidebar-open flex w-[min(18rem,88vw)] md:w-72 translate-x-0" : "aether-sidebar-closed flex w-0 -translate-x-full overflow-hidden"}`}
      >
        <div className="aether-sidebar-header chat-divider shrink-0 border-b p-4">
          <div className="aether-sidebar-brand mb-5 flex min-w-0 items-center gap-3">
            <img src="/aether-mark.svg" alt="Aether" className="aether-sidebar-brand-mark h-11 w-11 shrink-0 object-contain" />
            <div className="aether-sidebar-brand-copy flex min-w-[5.5rem] flex-1 flex-col items-start justify-center gap-0.5">
              <h1 className="whitespace-nowrap text-lg font-bold leading-tight tracking-wide">Aether</h1>
              <p className="whitespace-nowrap text-xs leading-tight text-gray-400">AI Assistant</p>
            </div>
            <button type="button" onClick={() => setSidebarOpen(false)} aria-label="Close chat sidebar" aria-expanded={sidebarOpen} className="aether-sidebar-toggle aether-sidebar-close-trigger relative z-[60] pointer-events-auto inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-green-500/25 bg-gray-900/70 text-lg text-gray-300 shadow-sm hover:border-green-400/60 hover:bg-green-950/50 hover:text-green-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"><span aria-hidden="true">‹</span></button>
          </div>

          <button
            type="button"
            onClick={handleNewChat}
            disabled={loading}
            className="aether-sidebar-new-chat min-h-11 w-full rounded-xl border border-gray-700 px-4 py-3 text-left font-medium transition hover:bg-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span className="mr-2">＋</span>
            {t("chat-new")}
          </button>
        </div>

        <div className={`aether-sidebar-section-panel w-full min-h-0 min-w-0 border-b border-gray-800 transition-[flex] duration-300 ${historyExpanded ? "flex flex-1 flex-col" : "shrink-0"}`}>
          <button
            type="button"
            onClick={() => {
              const nextExpanded = !historyExpanded;
              setHistoryExpanded(nextExpanded);
              if (nextExpanded) setWorkspaceExpanded(false);
            }}
            aria-expanded={historyExpanded}
            aria-controls="aether-chat-history-content"
            className="aether-sidebar-section-toggle box-border flex min-h-11 w-full items-center justify-between gap-3 px-5 py-3 text-left text-xs font-semibold uppercase tracking-[0.16em] text-gray-300 transition hover:text-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500"
          >
            <span>{t("chat-history")}</span>
            <span aria-hidden="true" className={`inline-block h-2 w-2 shrink-0 border-b-2 border-r-2 border-current transition-transform duration-300 ${historyExpanded ? "translate-y-0.5 rotate-[225deg]" : "-translate-y-0.5 rotate-45"}`}></span>
          </button>

          <div id="aether-chat-history-content" hidden={!historyExpanded} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3">
          {!loggedIn ? (
            <div className="rounded-lg p-3 text-sm text-gray-400">
              {t("chat-login-save")}
            </div>
          ) : historyLoading ? (
            <div className="p-3"><LoadingProgress label={t("chat-loading")} estimateSeconds={5} tone="dark" compact /></div>
          ) : conversations.length === 0 ? (
            <div className="mx-1 rounded-xl border border-dashed border-gray-700 bg-gray-900/40 p-4 text-center">
              <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-gray-800 text-lg text-gray-300" aria-hidden="true">
                ◷
              </div>
              <p className="text-sm font-medium text-gray-200">{t("chat-empty")}</p>
              <p className="mt-1 text-xs leading-relaxed text-gray-500">{t("chat-login-save")}</p>
              <button
                type="button"
                onClick={handleNewChat}
                disabled={loading}
                className="mt-3 inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg border border-gray-700 px-3 py-2 text-xs font-semibold text-gray-200 transition hover:border-gray-500 hover:bg-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span aria-hidden="true">＋</span>
                {t("chat-new")}
              </button>
            </div>
          ) : (
            <div className="space-y-1">
              {conversations.map((conversation) => {
                const isActiveConversation = conversationId === conversation.id;
                return (
                  <div
                    key={conversation.id}
                    role="group"
                    aria-label={conversation.title || t("chat-new")}
                    className={`group flex items-center gap-1 rounded-lg transition hover:bg-gray-800 ${
                      isActiveConversation ? "bg-gray-800" : ""
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => openConversation(conversation.id)}
                      aria-current={isActiveConversation ? "true" : undefined}
                      aria-label={`Open conversation: ${conversation.title || t("chat-new")}`}
                      className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg px-3 py-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <span className="shrink-0" aria-hidden="true">💬</span>
                      <span className="min-w-0 flex-1 truncate text-sm">
                        {conversation.title || t("chat-new")}
                      </span>
                      {isActiveConversation && <span className="sr-only">Current conversation</span>}
                    </button>

                    <button
                      type="button"
                      title={t("chat-delete")}
                      aria-label={`Delete conversation: ${conversation.title || t("chat-new")}`}
                      onClick={(event) => handleDeleteConversation(event, conversation.id)}
                      className="mr-1 inline-flex h-11 min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg px-2 py-1 text-gray-500 hover:bg-red-950 hover:text-red-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                    >
                      ×
                    </button>
                  </div>
                );
              })}
            </div>
          )}
          </div>
        </div>


        <div className={`aether-sidebar-section-panel w-full min-h-0 min-w-0 border-b border-gray-800 transition-[flex] duration-300 ${workspaceExpanded ? "flex flex-1 flex-col" : "shrink-0"}`}>
          <button
            type="button"
            onClick={() => {
              const nextExpanded = !workspaceExpanded;
              setWorkspaceExpanded(nextExpanded);
              if (nextExpanded) setHistoryExpanded(false);
            }}
            aria-expanded={workspaceExpanded}
            aria-controls="aether-workspace-navigation"
            className="aether-sidebar-section-toggle box-border flex min-h-11 w-full items-center justify-between gap-3 px-5 py-3 text-left text-xs font-semibold uppercase tracking-[0.16em] text-gray-300 transition hover:text-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500"
          >
            <span>Workspace</span>
            <span aria-hidden="true" className={`inline-block h-2 w-2 shrink-0 border-b-2 border-r-2 border-current transition-transform duration-300 ${workspaceExpanded ? "translate-y-0.5 rotate-[225deg]" : "-translate-y-0.5 rotate-45"}`}></span>
          </button>
          <nav id="aether-workspace-navigation" hidden={!workspaceExpanded} aria-label="Workspace navigation" className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain px-3 pb-3">
            <Link to="/chat" aria-current={location.pathname === "/chat" ? "page" : undefined} className={`flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${location.pathname === "/chat" ? "bg-primary/15 font-semibold text-primary" : "text-gray-300 hover:bg-gray-800"}`}>
              <span aria-hidden="true">✦</span><span>AI Assistant</span>
            </Link>
            {isMasterAdmin && (
              <Link to="/admin" className="flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-gray-300 transition hover:bg-gray-800">
                <span aria-hidden="true">⌘</span><span>Master Admin Console</span>
              </Link>
            )}
            <Link to="/settings?section=ai" className="flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-gray-300 transition hover:bg-gray-800">
              <span aria-hidden="true">◈</span><span>AI Preferences</span>
            </Link>
            <Link to="/storage" className={`flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${location.pathname === "/storage" ? "bg-primary/15 font-semibold text-primary" : "text-gray-300 hover:bg-gray-800"}`}><span aria-hidden="true">▣</span><span>Storage Manager</span></Link>
            <Link to="/settings?section=voice" className="flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-gray-300 transition hover:bg-gray-800">
              <span aria-hidden="true">♫</span><span>Voice & Language</span>
            </Link>
            {loggedIn ? (
              <Link to="/settings" className="flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-gray-300 transition hover:bg-gray-800">
                <span aria-hidden="true">⚙</span><span>User Settings</span>
              </Link>
            ) : (
              <Link to="/login" className="flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-gray-300 transition hover:bg-gray-800">
                <span aria-hidden="true">↪</span><span>Sign in for Settings</span>
              </Link>
            )}
          </nav>
        </div>

        <div className="aether-sidebar-profile chat-divider mt-auto w-full min-w-0 shrink-0 border-t border-gray-800 bg-gray-950/95 p-3">
          {loggedIn ? (
            <button
              type="button"
              onClick={() => setProfileModalOpen(true)}
              aria-label="Open user profile"
              aria-haspopup="dialog"
              className="group flex w-full min-w-0 items-center gap-3 rounded-xl border border-transparent p-2 text-left transition duration-300 hover:border-emerald-500/25 hover:bg-emerald-950/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-emerald-500/30 bg-gradient-to-br from-emerald-500/25 to-gray-900 text-sm font-bold text-emerald-200 shadow-inner">
                {String(currentUser?.name || currentUser?.fullName || currentUser?.username || currentUser?.email || "U").trim().charAt(0).toUpperCase()}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-semibold text-gray-100 group-hover:text-emerald-200">
                  {currentUser?.name || currentUser?.fullName || currentUser?.username || currentUser?.email?.split("@")[0] || "User"}
                </span>
                <span className="truncate text-xs text-gray-500">{currentUser?.email || "View profile"}</span>
              </span>
              <span aria-hidden="true" className="shrink-0 text-gray-500 transition group-hover:translate-x-0.5 group-hover:text-emerald-300">›</span>
            </button>
          ) : (
            <Link to="/login" aria-label="Sign in" className="group flex w-full min-w-0 items-center gap-3 rounded-xl border border-transparent p-2 transition hover:border-emerald-500/25 hover:bg-emerald-950/30">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-emerald-500/30 bg-gray-900 text-sm text-emerald-200">?</span>
              <span className="min-w-0 flex-1 text-sm font-semibold text-gray-100">Sign in</span>
              <span aria-hidden="true" className="text-gray-500">›</span>
            </Link>
          )}
        </div>
      </aside>

      {profileModalOpen && (
        <ChatFeatureModal label="User profile" onClose={() => setProfileModalOpen(false)}>
          <div className="border-b border-gray-800 p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-emerald-500/40 bg-gradient-to-br from-emerald-500/25 to-gray-900 text-lg font-bold text-emerald-200">
                {String(currentUser?.name || currentUser?.fullName || currentUser?.username || currentUser?.email || "U").trim().charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-lg font-semibold text-gray-100">{currentUser?.name || currentUser?.fullName || currentUser?.username || "User"}</h2>
                <p className="truncate text-sm text-gray-400">{currentUser?.email || "Account profile"}</p>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 p-5">
            <p className="text-sm text-gray-400">Manage your account details and preferences in settings.</p>
            <div className="flex gap-2">
              <button type="button" onClick={handleProfileLogout} className="min-h-10 rounded-lg border border-red-500/40 px-4 py-2 text-sm font-medium text-red-300 transition hover:border-red-400 hover:bg-red-950/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500">Log out</button>
              <button type="button" onClick={() => setProfileModalOpen(false)} className="min-h-10 rounded-lg border border-gray-700 px-4 py-2 text-sm text-gray-300 transition hover:bg-gray-800">Close</button>
              <Link to="/settings" onClick={() => setProfileModalOpen(false)} className="inline-flex min-h-10 items-center rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-600">Open settings</Link>
            </div>
          </div>
        </ChatFeatureModal>
      )}

      {/* Main Chat */}
      <main
        className="chat-main-surface relative isolate flex min-h-0 min-w-0 flex-1 flex-col" data-element-theme={userPreferences.chatElementTheme || "forest"}
        onDragEnter={(event) => { if (Array.from(event.dataTransfer?.types || []).includes("Files")) { event.preventDefault(); setImageDragActive(true); } }}
        onDragOver={(event) => { if (Array.from(event.dataTransfer?.types || []).includes("Files")) { event.preventDefault(); event.dataTransfer.dropEffect = "copy"; setImageDragActive(true); } }}
        onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setImageDragActive(false); }}
        onDrop={handleImageDrop}
      >
        <div className="aether-color-customizer absolute right-3 top-3 z-[70] sm:right-5 sm:top-4">
          <button
            type="button"
            onClick={() => setColorPickerOpen((open) => !open)}
            aria-expanded={colorPickerOpen}
            aria-controls="aether-color-palette"
            aria-label="Customize chat colors"
            title="Customize chat colors"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--primary)]/40 bg-[var(--card)]/95 px-3 text-sm font-medium text-[var(--foreground)] shadow-lg backdrop-blur-md transition hover:-translate-y-0.5 hover:border-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
          >
            <span aria-hidden="true">🎨</span>
            <span className="hidden sm:inline">Colors</span>
          </button>
          {colorPickerOpen && (
            <div id="aether-color-palette" role="group" aria-label="Choose chat color and elemental effect" className="absolute right-0 mt-2 max-h-[min(78dvh,620px)] w-[min(19rem,calc(100vw-1.5rem))] overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--card)] p-3 text-[var(--foreground)] shadow-2xl backdrop-blur-xl">
              <p className="mb-2 text-xs font-semibold tracking-wide opacity-75">COLOR PALETTES</p>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { name: "Emerald", primary: "#10b981", accent: "#064e3b" },
                  { name: "Ocean", primary: "#0ea5e9", accent: "#0c4a6e" },
                  { name: "Violet", primary: "#8b5cf6", accent: "#4c1d95" },
                  { name: "Rose", primary: "#f43f5e", accent: "#881337" },
                  { name: "Amber", primary: "#f59e0b", accent: "#78350f" },
                  { name: "Blue", primary: "#3b82f6", accent: "#1e3a8a" },
                ].map((palette) => (
                  <button key={palette.name} type="button" onClick={() => {
                    updateSettings({ primary: palette.primary, accent: palette.accent });
                  }} aria-label={palette.name + " color"} title={palette.name}
                    className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border border-[var(--border)] p-2 transition hover:scale-105 hover:border-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] ${settings.primary === palette.primary ? "ring-2 ring-[var(--primary)]" : ""}`}>
                    <span className="h-6 w-6 rounded-full shadow-inner" style={{ background: palette.primary }} />
                    <span className="text-[10px]">{palette.name}</span>
                  </button>
                ))}
              </div>
              <div className="my-3 border-t border-[var(--border)]" />
              <p className="mb-2 text-xs font-semibold tracking-wide opacity-75">ELEMENTAL DESIGN & ANIMATION</p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: "forest", name: "Forest", icon: "🌿", primary: "#10b981", accent: "#064e3b", description: "Flowing aurora" },
                  { id: "ocean", name: "Ocean", icon: "🌊", primary: "#06b6d4", accent: "#164e63", description: "Wave currents" },
                  { id: "fire", name: "Fire", icon: "🔥", primary: "#f97316", accent: "#7c2d12", description: "Rising embers" },
                  { id: "ice", name: "Ice", icon: "❄️", primary: "#38bdf8", accent: "#164e63", description: "Frost shimmer" },
                  { id: "cosmic", name: "Cosmic", icon: "🌌", primary: "#a78bfa", accent: "#4c1d95", description: "Nebula drift" },
                  { id: "lightning", name: "Lightning", icon: "⚡", primary: "#facc15", accent: "#713f12", description: "Electric pulses" },
                ].map((element) => (
                  <button key={element.id} type="button"
                    onClick={() => {
                      updateSettings({
                        primary: element.primary,
                        accent: element.accent,
                        userPreferences: { ...userPreferences, chatElementTheme: element.id },
                      });
                    }}
                    aria-pressed={(userPreferences.chatElementTheme || "forest") === element.id}
                    className={`flex min-w-0 items-center gap-2 rounded-xl border p-2 text-left transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] ${(userPreferences.chatElementTheme || "forest") === element.id ? "border-[var(--primary)] bg-[var(--primary)]/10 ring-1 ring-[var(--primary)]" : "border-[var(--border)] hover:border-[var(--primary)]"}`}>
                    <span className="text-xl" aria-hidden="true">{element.icon}</span>
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold">{element.name}</span>
                      <span className="block truncate text-[10px] opacity-65">{element.description}</span>
                    </span>
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => setColorPickerOpen(false)} className="mt-3 w-full rounded-lg border border-[var(--border)] px-3 py-2 text-xs hover:bg-[var(--accent)]">Done</button>
            </div>)}
        </div>
        {!sidebarOpen && <button type="button" onClick={() => setSidebarOpen(true)} aria-label="Open chat sidebar" aria-expanded={sidebarOpen} className="aether-sidebar-toggle aether-sidebar-open-trigger pointer-events-auto absolute left-2 top-2 z-[60] inline-flex h-10 w-10 items-center justify-center rounded-xl border border-green-500/30 bg-gray-950/90 text-gray-200 shadow-lg shadow-green-950/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"><span className="aether-sidebar-toggle-mark"><img src="/aether-mark.svg" alt="" aria-hidden="true" /></span></button>}
        {imageDragActive && (
          <div className="pointer-events-none absolute inset-3 z-20 flex items-center justify-center rounded-2xl border-2 border-dashed border-primary bg-primary/20 text-center text-lg font-semibold text-white">
            Drop supported attachments here
          </div>
        )}
        {screenInputOpen && (
          <ScreenInputEnvironment
            onCapture={(file) => {
              if (file?.type?.startsWith("image/")) addImageFiles([file]);
              else if (file) addVideoFile(file);
            }}
            onClose={() => setScreenInputOpen(false)}
          />
        )}
        {cameraOpen && (
          <ChatFeatureModal label="Camera capture" onClose={closeCamera}>
            <div className="w-full max-w-2xl p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-semibold text-white">Take a photo</h3>
                <button type="button" onClick={closeCamera} className="rounded-lg px-3 py-2 text-gray-300 hover:bg-gray-800" aria-label="Close camera">✕</button>
              </div>
              {cameraError ? (
                <div role="alert" className="rounded-xl border border-red-900 bg-red-950/50 p-4 text-sm text-red-300">{cameraError}</div>
              ) : (
                <video ref={cameraVideoRef} autoPlay playsInline muted className="max-h-[65vh] w-full rounded-xl bg-black object-contain" />
              )}
              <div className="mt-4 flex justify-end gap-2">
                <button type="button" onClick={closeCamera} className="rounded-xl border border-gray-700 px-4 py-2 text-sm text-gray-200 hover:bg-gray-800">Cancel</button>
                {!cameraError && <button type="button" onClick={captureCameraPhoto} className="rounded-xl bg-primary px-5 py-2 text-sm font-semibold text-white hover:opacity-90">Capture photo</button>}
                {cameraError && <button type="button" onClick={openCamera} className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white hover:opacity-90">Try again</button>}
              </div>
            </div>
          </ChatFeatureModal>
        )}
        

        {storageUploadProgress && !storageUploadProgress.error && <div className="chat-upload-progress mx-3 mb-2 w-auto min-w-0 rounded-2xl border border-emerald-700/40 px-3 py-3 text-xs sm:mx-auto sm:max-w-3xl sm:px-4"><div className="chat-upload-progress-heading flex min-w-0 flex-wrap items-center justify-between gap-2 sm:gap-3"><span className="chat-upload-progress-filename min-w-0 flex-1 truncate">Saving attachment: {storageUploadProgress.fileName || "File"}</span><div className="flex shrink-0 items-center gap-2 sm:gap-3"><span className="chat-upload-progress-percent">{storageUploadProgress.totalBytes ? Math.round((storageUploadProgress.completedBytes / storageUploadProgress.totalBytes) * 100) : 0}%</span><button type="button" onClick={() => storageUploadControllerRef.current?.abort()} className="chat-upload-progress-cancel inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg px-3 py-2">Cancel</button></div></div><div className="chat-upload-progress-track mt-3 h-2 overflow-hidden rounded-full"><div className="chat-upload-progress-fill h-full rounded-full transition-all duration-300" style={{ width: `${storageUploadProgress.totalBytes ? Math.min(100, (storageUploadProgress.completedBytes / storageUploadProgress.totalBytes) * 100) : 3}%` }} /></div></div>}
        {storageUploadProgress?.error && <p role="status" className="mx-3 mb-2 rounded-lg border border-amber-700/40 bg-amber-950/20 px-3 py-2 text-xs text-amber-200 sm:mx-auto sm:max-w-3xl">Server Storage upload unavailable. Using the existing attachment transfer path. {storageUploadProgress.error}</p>}
        {/* Messages */}
        <section className="chat-messages min-h-0 min-w-0 flex-1 overscroll-contain overflow-y-auto px-3 pt-8 pb-5 sm:px-5 sm:pt-10 sm:pb-6 md:px-8">
          <div className="mx-auto w-full max-w-5xl space-y-5 sm:space-y-6">
            {messages.map((message, index) => (
              <div
                key={`${index}-${message.role}`}
                className={`chat-message-row flex min-w-0 items-start gap-2.5 sm:gap-3 ${
                  message.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                {message.role !== "user" && (
                  <div className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-emerald-50 p-1 ring-1 ring-emerald-700/15 shadow-sm dark:bg-emerald-950" title={assistantName} aria-label={assistantName}>
                    <img src="/aether-mark.svg" alt="" className="h-full w-full object-contain" />
                  </div>
                )}

                <div
                  role="group"
                  aria-label={message.role === "user" ? "Your message" : `${assistantName} response`}
                  className={`chat-message-bubble min-w-0 max-w-[calc(100%-2.75rem)] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-3 text-sm leading-7 shadow-sm [overflow-wrap:anywhere] sm:max-w-[88%] sm:px-4 md:max-w-[84%] ${
                    message.role === "user"
                      ? "chat-message-user ml-auto translate-z-[18px] pointer-fine:hover:translate-z-[26px] rounded-br-md bg-primary text-white"
                      : "chat-message-assistant translate-z-0 rounded-bl-md border border-gray-800 bg-gray-900 text-gray-100 shadow-black/5"
                  }`}
                >
                  {Array.isArray(message.imagePreviews) && message.imagePreviews.map((src, imageIndex) => <button key={imageIndex} type="button" onClick={() => openAttachmentPreview({ fileName: `Attached image ${imageIndex + 1}`, mimeType: String(src).match(/^data:([^;,]+)/)?.[1] || "image/png", sizeBytes: 0, dataUrl: src })} aria-label={`Open attached image ${imageIndex + 1} in full-screen preview`} className="chat-message-image-preview mb-2 mr-1 inline-flex max-w-[48%] cursor-zoom-in overflow-hidden rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:mr-2"><img src={src} alt={`Attached image ${imageIndex + 1}`} className="max-h-40 max-w-full object-contain" /></button>)}
                  {message.content && (message.role === "assistant" ? <MarkdownMessage content={message.content} /> : <p>{message.content}</p>)}
                  {message.content && <button type="button" onClick={() => openAttachmentPreview({ fileName: message.role === "assistant" ? `Aether response ${index + 1}.md` : `Your message ${index + 1}.txt`, mimeType: message.role === "assistant" ? "text/markdown" : "text/plain", sizeBytes: new Blob([String(message.content)]).size, textContent: String(message.content) })} aria-label={`Open ${message.role === "user" ? "your message" : "Aether response"} ${index + 1} in device fullscreen preview`} className="mt-2 inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-current/20 px-2.5 py-1 text-[11px] font-medium opacity-80 transition hover:bg-black/10 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">⛶ Open full-screen</button>}
                  {message.role === "user" && message.processingStatus && <p role="status" className="mt-1 text-[10px] opacity-75">{message.processingStatus === "pending" ? "Processing…" : message.processingStatus === "failed" ? `Failed: ${message.processingError || "AI request failed. Retry is available."}` : "Completed"}</p>}
                  {Array.isArray(message.attachmentNames) && message.attachmentNames.length > 0 && <div className="mt-3 flex min-w-0 flex-wrap gap-1.5">{message.attachmentNames.map((name, attachmentIndex) => <span key={`${name}-${attachmentIndex}`} className="max-w-full break-all rounded-md border border-white/15 bg-black/10 px-2 py-1 text-[10px]">{name}</span>)}</div>}
                  {message.role === "user" && Array.isArray(message.serverStorageAttachments) && message.serverStorageAttachments.length > 0 && <div className="mt-2 space-y-2">{message.serverStorageAttachments.map((attachment) => <div key={attachment.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-white/15 bg-black/10 px-2 py-2 text-[11px]"><span className="min-w-0 flex-1 truncate">📎 {attachment.fileName}{attachment.versionGroupId && attachment.versionNumber ? " · v" + attachment.versionNumber : ""}</span><button type="button" disabled={Boolean(storageFileBusy)} onClick={() => void openServerStorageAttachment(attachment, "preview")} className="rounded-md border border-white/20 px-2 py-1 disabled:opacity-40">{storageFileBusy === attachment.id ? "Loading…" : "Preview"}</button><button type="button" disabled={Boolean(storageFileBusy)} onClick={() => void openServerStorageAttachment(attachment, "download")} className="rounded-md border border-white/20 px-2 py-1 disabled:opacity-40">Download</button></div>)}</div>}
                  {Array.isArray(message.generatedFiles) && message.generatedFiles.length > 0 && <div className="mt-3 space-y-2 rounded-xl border border-emerald-700/40 bg-emerald-950/20 p-3"><p className="text-[11px] font-semibold text-emerald-300">AI generated files</p>{message.generatedFiles.map((file) => <div key={file.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-white/10 bg-black/10 px-2 py-2 text-[11px]"><span className="min-w-0 flex-1 truncate">✨ {file.fileName} · {Number(file.size || 0).toLocaleString()} bytes</span><button type="button" disabled={Boolean(storageFileBusy)} onClick={() => void openServerStorageAttachment(file, "preview")} className="rounded-md border border-white/20 px-2 py-1 disabled:opacity-40">Preview</button><button type="button" disabled={Boolean(storageFileBusy)} onClick={() => void openServerStorageAttachment(file, "download")} className="rounded-md border border-white/20 px-2 py-1 disabled:opacity-40">Download</button></div>)}</div>}
                  {message.markdownAttachment && <details className="mt-2 rounded-lg border border-white/15 bg-black/10 p-2"><summary className="cursor-pointer text-[11px] font-medium">{message.markdownAttachment.fileName} · Markdown preview</summary><pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words text-[11px] leading-5">{message.markdownAttachment.textContent}</pre><div className="mt-2 flex gap-2"><button type="button" onClick={() => void copyChatMessage(message.markdownAttachment.textContent)} className="rounded-md border border-white/15 px-2 py-1 text-[10px]">Copy Markdown</button><button type="button" onClick={() => { const blob = new Blob([message.markdownAttachment.textContent], { type: "text/markdown;charset=utf-8" }); const url = URL.createObjectURL(blob); const anchor = document.createElement("a"); anchor.href = url; anchor.download = message.markdownAttachment.fileName || "document.md"; anchor.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000); }} className="rounded-md border border-white/15 px-2 py-1 text-[10px]">Download Markdown</button></div></details>}
                  <ChatMessageEnvironment
                    message={message}
                    onPreviewAttachment={(attachment) => void openServerStorageAttachment(attachment, "preview")}
                    onRetry={() => void retryChatMessage(index)}
                    retryDisabled={loading || !canRetryChatMessage(index)}
                    retryTitle={canRetryChatMessage(index) ? "Retry this message" : "Retry is unavailable for attachments without retained Server Storage references or empty text"}
                  />
                </div>

                {message.role === "assistant" && Array.isArray(message.knowledgeSources) && message.knowledgeSources.length > 0 && (
                  <div className="chat-source-card mt-2 max-w-2xl rounded-lg border border-gray-800 bg-gray-900/70 p-3 text-xs text-gray-400">
                    <p className="mb-2 font-semibold text-gray-300">Knowledge sources</p>
                    <ul className="space-y-1">
                      {message.knowledgeSources.map((source) => (
                        <li key={source.documentId}>
                          <span className="text-gray-200">{source.title}</span>
                          {Number.isSafeInteger(source.versionNumber) && <span> · v{source.versionNumber}</span>}
                          {Array.isArray(source.chunkIndexes) && source.chunkIndexes.length > 0 && <span> · chunks {source.chunkIndexes.map((index) => index + 1).join(", ")}</span>}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {message.role === "user" && (
                  <div className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gray-700 text-xs font-semibold shadow-sm">
                    U
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex min-w-0 items-start gap-3">
                <div className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary font-semibold shadow-sm">
                  AI
                </div>

                <div className="chat-thinking motion-safe:animate-float min-w-0 w-full max-w-sm rounded-2xl border border-gray-800 bg-gray-900 px-3 py-3 shadow-sm sm:px-4">
                  <LoadingProgress label="AI is preparing your response" estimateSeconds={15} tone="dark" progress={aiProgress?.progress ?? null} stage={aiProgress?.stage ?? ""} remainingSeconds={aiProgress?.remainingSeconds ?? null} />
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </section>

        {/* Error */}
        {(apiErrorDetails || error) && (
          <div className="mx-auto w-full max-w-3xl px-4">
            {apiErrorDetails ? (
              <ApiErrorNotice
                error={apiErrorDetails}
                onDismiss={() => { setApiErrorDetails(null); setError(""); }}
              />
            ) : (
              <div role="alert" className="flex items-start justify-between gap-3 rounded-lg border border-red-900 bg-red-950/50 px-4 py-3 text-sm text-red-300">
                <span>{error}</span>
                <button type="button" onClick={() => setError("")} className="shrink-0 text-red-300 hover:text-white" aria-label="Dismiss error">×</button>
              </div>
            )}
          </div>
        )}

        {/* Input */}
        <footer className="chat-divider chat-footer sticky bottom-0 z-20 min-w-0 border-t px-3 pt-5 pb-[env(safe-area-inset-bottom)] sm:px-5 sm:pt-6 sm:pb-4 md:px-8">
          {selectedAttachmentCount > 0 && (
            <div className="chat-attachment-summary mx-auto mb-3 flex w-full max-w-3xl flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-800/60 bg-emerald-950/20 px-3 py-2.5">
              <div className="flex min-w-0 items-center gap-2 text-xs text-emerald-100">
                <span aria-hidden="true" className="text-base">📎</span>
                <span className="font-semibold">{selectedAttachmentCount} {selectedAttachmentCount === 1 ? "attachment" : "attachments"} ready</span>
                <span className="hidden text-emerald-200/60 sm:inline">· Preview or remove files below</span>
              </div>
              <span className="text-[10px] text-emerald-200/60">Review before sending</span>
            </div>
          )}
          {selectedVideo && (
            <div className="mx-auto mb-3 flex max-w-3xl items-center justify-between gap-3 rounded-xl border border-violet-700/60 bg-violet-950/20 p-3 text-sm text-violet-200">
              <span className="truncate">🎬 {selectedVideo.fileName} · {(selectedVideo.sizeBytes / (1024 * 1024)).toFixed(1)} MB</span>
              <InputAttachmentActions item={selectedVideo} onPreview={openAttachmentPreview} onRemove={() => setSelectedVideo(null)} disabled={loading} />
            </div>
          )}
          {selectedAudio && (
            <div className="mx-auto mb-3 flex max-w-3xl items-center justify-between gap-3 rounded-xl border border-cyan-700/60 bg-cyan-950/20 p-3 text-sm text-cyan-200">
              <span className="truncate">🎵 {selectedAudio.fileName} · {(selectedAudio.sizeBytes / (1024 * 1024)).toFixed(1)} MB</span>
              <InputAttachmentActions item={selectedAudio} onPreview={openAttachmentPreview} onRemove={() => setSelectedAudio(null)} disabled={loading} />
            </div>
          )}
          {selectedDeveloperFiles.length > 0 && (
            <div className="mx-auto mb-3 flex max-w-3xl flex-wrap items-center gap-2 rounded-xl border border-primary/40 bg-primary/10 p-3">
              {selectedDeveloperFiles.map((file, index) => <span key={`${file.fileName}-${index}`} className="flex items-center gap-2 rounded-lg bg-gray-900 px-2 py-1 text-xs text-gray-300">{file.fileName}<InputAttachmentActions item={file} onPreview={openAttachmentPreview} onRemove={() => setSelectedDeveloperFiles((current) => current.filter((_, itemIndex) => itemIndex !== index))} disabled={loading} /></span>)}
              <span className="text-xs text-gray-500">{selectedDeveloperFiles.length}/50 files</span>
            </div>
          )}
          {selectedDeveloperProject && (
            <div className="mx-auto mb-3 flex max-w-3xl items-center gap-2 rounded-xl border border-primary/40 bg-primary/10 p-3">
              <span aria-hidden="true">🗂️</span><span className="min-w-0 flex-1 truncate text-xs text-gray-300">{selectedDeveloperProject.fileName}</span>
              <span className="text-xs text-gray-500">{(selectedDeveloperProject.sizeBytes / (1024 * 1024)).toFixed(1)} MB</span>
              <InputAttachmentActions item={selectedDeveloperProject} onPreview={openAttachmentPreview} onRemove={() => setSelectedDeveloperProject(null)} disabled={loading} />
            </div>
          )}
          {selectedSpreadsheets.length > 0 && (
            <div className="chat-attachment-list mx-3 mb-3 flex min-w-0 flex-wrap items-center gap-2 rounded-xl border border-gray-700 p-2 sm:mx-auto sm:max-w-3xl">
              {selectedSpreadsheets.map((spreadsheet, index) => (
                <div key={`${spreadsheet.fileName}-${index}`} className="flex min-h-11 min-w-0 max-w-full items-center gap-2 rounded-lg bg-gray-900 px-3 py-2">
                  <span aria-hidden="true">📊</span><span className="min-w-0 max-w-[min(10rem,42vw)] truncate text-xs text-gray-300">{spreadsheet.fileName}</span>
                  <InputAttachmentActions item={spreadsheet} onPreview={openAttachmentPreview} onRemove={() => setSelectedSpreadsheets((current) => current.filter((_, itemIndex) => itemIndex !== index))} disabled={loading} />
                </div>
              ))}
              <span className="text-xs text-gray-500">{selectedSpreadsheets.length}/5 · {(selectedSpreadsheets.reduce((sum, item) => sum + item.sizeBytes, 0) / (1024 * 1024)).toFixed(1)} MB</span>
            </div>
          )}
          {selectedPresentation && (
            <div className="mx-auto mb-3 flex max-w-3xl items-center gap-2 rounded-xl border border-orange-700/60 bg-orange-950/10 p-2">
              <span aria-hidden="true">📽️</span><span className="min-w-0 flex-1 truncate text-xs text-gray-300">{selectedPresentation.fileName}</span><span className="text-xs text-gray-500">{(selectedPresentation.sizeBytes/(1024*1024)).toFixed(1)} MB</span>
              <InputAttachmentActions item={selectedPresentation} onPreview={openAttachmentPreview} onRemove={() => setSelectedPresentation(null)} disabled={loading} />
            </div>
          )}
          {selectedStructuredData.length > 0 && (
            <div className="mx-auto mb-3 flex max-w-3xl flex-wrap items-center gap-2 rounded-xl border border-amber-700/60 bg-amber-950/10 p-2">
              {selectedStructuredData.map((item, index) => (
                <div key={`${item.fileName}-${index}`} className="flex min-h-11 min-w-0 max-w-full items-center gap-2 rounded-lg bg-gray-900 px-3 py-2">
                  <span aria-hidden="true">🧩</span><span className="min-w-0 max-w-[min(10rem,42vw)] truncate text-xs text-gray-300">{item.fileName}</span>
                  <InputAttachmentActions item={item} onPreview={openAttachmentPreview} onRemove={() => setSelectedStructuredData((current) => current.filter((_, itemIndex) => itemIndex !== index))} disabled={loading} />
                </div>
              ))}
              <span className="text-xs text-gray-500">{selectedStructuredData.length}/5 · {(selectedStructuredData.reduce((sum, item) => sum + item.sizeBytes, 0) / (1024 * 1024)).toFixed(1)} MB</span>
            </div>
          )}
          {selectedPst && (
            <div className="mx-auto mb-3 flex max-w-3xl items-center gap-2 rounded-xl border border-primary/40 bg-primary/5 p-2">
              <span aria-hidden="true">📂</span><span className="min-w-0 flex-1 truncate text-xs text-gray-300">{selectedPst.fileName} · {(selectedPst.sizeBytes / (1024 * 1024)).toFixed(1)} MB · Outlook mailbox</span>
              <InputAttachmentActions item={selectedPst} onPreview={openAttachmentPreview} onRemove={() => setSelectedPst(null)} disabled={loading} />
            </div>
          )}
          {selectedMbox && (
            <div className="mx-auto mb-3 flex max-w-3xl items-center gap-2 rounded-xl border border-rose-700/60 bg-rose-950/10 p-2">
              <span aria-hidden="true">📬</span><span className="min-w-0 flex-1 truncate text-xs text-gray-300">{selectedMbox.fileName} · {(selectedMbox.sizeBytes / (1024 * 1024)).toFixed(1)} MB · MBOX mailbox</span>
              <InputAttachmentActions item={selectedMbox} onPreview={openAttachmentPreview} onRemove={() => setSelectedMbox(null)} disabled={loading} />
            </div>
          )}
          {selectedOutlookMsg && (
            <div className="mx-auto mb-3 flex max-w-3xl items-center gap-2 rounded-xl border border-orange-700/60 bg-orange-950/10 p-2">
              <span aria-hidden="true">📨</span><span className="min-w-0 flex-1 truncate text-xs text-gray-300">{selectedOutlookMsg.fileName} · {(selectedOutlookMsg.sizeBytes / (1024 * 1024)).toFixed(1)} MB</span>
              <InputAttachmentActions item={selectedOutlookMsg} onPreview={openAttachmentPreview} onRemove={() => setSelectedOutlookMsg(null)} disabled={loading} />
            </div>
          )}
          {selectedEmail && (
            <div className="mx-auto mb-3 flex max-w-3xl items-center gap-2 rounded-xl border border-rose-700/60 bg-rose-950/10 p-2">
              <span aria-hidden="true">✉️</span><span className="min-w-0 flex-1 truncate text-xs text-gray-300">{selectedEmail.fileName} · {(selectedEmail.sizeBytes / (1024 * 1024)).toFixed(1)} MB</span>
              <InputAttachmentActions item={selectedEmail} onPreview={openAttachmentPreview} onRemove={() => setSelectedEmail(null)} disabled={loading} />
            </div>
          )}
          {selectedMhtml && (
            <div className="mx-auto mb-3 flex max-w-3xl items-center gap-2 rounded-xl border border-teal-700/60 bg-teal-950/10 p-2">
              <span aria-hidden="true">🗃️</span><span className="min-w-0 flex-1 truncate text-xs text-gray-300">{selectedMhtml.fileName} · {(selectedMhtml.sizeBytes / (1024 * 1024)).toFixed(1)} MB</span>
              <InputAttachmentActions item={selectedMhtml} onPreview={openAttachmentPreview} onRemove={() => setSelectedMhtml(null)} disabled={loading} />
            </div>
          )}
          {selectedEbook && (
            <div className="mx-auto mb-3 flex max-w-3xl items-center gap-2 rounded-xl border border-emerald-700/60 bg-emerald-950/10 p-2">
              <span aria-hidden="true">📚</span><span className="min-w-0 flex-1 truncate text-xs text-gray-300">{selectedEbook.fileName} · {(selectedEbook.sizeBytes / (1024 * 1024)).toFixed(1)} MB</span>
              <InputAttachmentActions item={selectedEbook} onPreview={openAttachmentPreview} onRemove={() => setSelectedEbook(null)} disabled={loading} />
            </div>
          )}
          {selectedHtmlDocuments.length > 0 && (
            <div className="mb-2 flex flex-wrap items-center gap-2 rounded-lg border border-sky-900 bg-sky-950/20 p-2">
              {selectedHtmlDocuments.map((item, index) => <span key={`${item.fileName}-${index}`} className="flex items-center gap-2 rounded-lg bg-gray-900 px-2 py-1 text-xs text-gray-300">🌐 {item.fileName} · {(item.sizeBytes / (1024 * 1024)).toFixed(1)} MB<InputAttachmentActions item={item} onPreview={openAttachmentPreview} onRemove={() => setSelectedHtmlDocuments((current) => current.filter((_, itemIndex) => itemIndex !== index))} disabled={loading} /></span>)}
              <span className="text-xs text-gray-500">{selectedHtmlDocuments.length}/5 HTML documents · {(selectedHtmlDocuments.reduce((sum, item) => sum + item.sizeBytes, 0) / (1024 * 1024)).toFixed(1)} MB</span>
            </div>
          )}
          {selectedDocuments.length > 0 && (
            <div className="mx-3 mb-3 flex min-w-0 flex-wrap items-center gap-2 rounded-xl border border-gray-700 p-2 sm:mx-auto sm:max-w-3xl">
              {selectedDocuments.map((document, index) => (
                <div key={`${document.fileName}-${index}`} className="chat-attachment-chip chat-document-chip flex min-h-11 min-w-0 max-w-full items-center gap-2 rounded-lg bg-gray-900 px-3 py-2">
                  <span aria-hidden="true">📄</span><span className="min-w-0 max-w-[min(10rem,42vw)] truncate text-xs text-gray-300">{document.fileName}</span>
                  <InputAttachmentActions item={document} onPreview={openAttachmentPreview} onRemove={() => setSelectedDocuments((current) => current.filter((_, itemIndex) => itemIndex !== index))} disabled={loading} />
                </div>
              ))}
              <span className="text-xs text-gray-500">{selectedDocuments.length}/5 · {(selectedDocuments.reduce((sum, item) => sum + item.sizeBytes, 0) / (1024 * 1024)).toFixed(1)} MB</span>
            </div>
          )}
          {selectedImages.length > 0 && (
            <div className="mx-3 mb-3 flex min-w-0 flex-wrap items-center gap-2 rounded-xl border border-gray-700 p-2 sm:mx-auto sm:max-w-3xl">
              {selectedImages.map((image, index) => (
                <div key={`${image.fileName}-${index}`} className="chat-attachment-chip chat-image-chip flex min-h-14 min-w-0 max-w-full items-center gap-2 rounded-lg bg-gray-900 p-1">
                  <img src={image.dataUrl} alt={`Selected image ${index + 1}`} className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                  <span className="min-w-0 max-w-[min(6rem,30vw)] truncate text-xs text-gray-300">{image.fileName}</span>
                  <InputAttachmentActions item={image} onPreview={openAttachmentPreview} onRemove={() => setSelectedImages((current) => current.filter((_, itemIndex) => itemIndex !== index))} disabled={loading} />
                </div>
              ))}
              <span className="text-xs text-gray-500">{selectedImages.length}/20 · {(selectedImages.reduce((sum, image) => sum + image.sizeBytes, 0) / (1024 * 1024)).toFixed(1)} MB</span>
            </div>
          )}
          {inputPickerOpen && typeof document !== "undefined" && createPortal((
            <div
              className="chat-input-modal chat-input-modal-overlay fixed inset-0 z-[9999] flex items-center justify-center bg-black/75 p-2 backdrop-blur-sm sm:p-4"
              role="presentation"
              onClick={(event) => {
                if (event.target === event.currentTarget) setInputPickerOpen(false);
              }}
            >
              <section
                id="chat-input-options"
                role="dialog"
                aria-modal="true"
                aria-labelledby="chat-input-modal-title"
                tabIndex={-1}
                onClick={(event) => event.stopPropagation()}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    event.preventDefault();
                    setInputPickerOpen(false);
                  }
                }}
                className="chat-input-modal-panel flex max-h-[92dvh] w-full max-w-5xl min-h-0 flex-col overflow-hidden rounded-2xl border border-gray-700 bg-gray-950 shadow-2xl outline-none sm:max-h-[88dvh]"
              >
              <div className="chat-input-modal-header flex shrink-0 items-center justify-between gap-3 border-b border-gray-800 bg-gray-900/90 px-3 py-3 sm:px-5">
                <div className="min-w-0">
                  <p id="chat-input-modal-title" className="text-sm font-semibold text-gray-100 sm:text-base">Aether · Inputs & Tools</p>
                  <p className="mt-0.5 text-[10px] text-gray-500 sm:text-xs">Choose files, connect sources, or open an AI tool.</p>
                </div>
                <button type="button" onClick={() => setInputPickerOpen(false)} aria-label="Close inputs and tools" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-gray-700 text-lg text-gray-400 transition hover:bg-gray-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500">×</button>
              </div>
              <div className="chat-input-modal-body min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-5">
              <div className="chat-input-section-label mb-1 text-[10px] font-semibold uppercase tracking-wide text-gray-500">Aether tools</div>
          <div className="chat-quick-actions mb-3 grid grid-cols-2 gap-1.5 border-b border-gray-800 pb-3 sm:grid-cols-3">
            <button type="button" onClick={() => openFeatureModal(setKnowledgePanelOpen)} className="rounded-lg border border-emerald-800/70 px-2.5 py-2 text-left text-xs text-emerald-200 hover:bg-emerald-950/40">
              {knowledgePanelOpen ? "Close Knowledge" : "Structure Knowledge"}
            </button>
            <button type="button" onClick={() => openFeatureModal(setGoalPlanningPanelOpen)} className="rounded-lg border border-emerald-800/70 px-2.5 py-2 text-left text-xs text-emerald-200 hover:bg-emerald-950/40">{goalPlanningPanelOpen ? "Close Plan" : "Plan Goal"}</button>
            <button type="button" onClick={() => openFeatureModal(setProgressTrackingPanelOpen)} className="rounded-lg border border-emerald-800/70 px-2.5 py-2 text-left text-xs text-emerald-200 hover:bg-emerald-950/40">{progressTrackingPanelOpen ? "Close Progress" : "Track Progress"}</button>
            <button type="button" onClick={() => openFeatureModal(setCommunicationPanelOpen)} className="rounded-lg border border-emerald-800/70 px-2.5 py-2 text-left text-xs text-emerald-200 hover:bg-emerald-950/40">{communicationPanelOpen ? "Close Communication" : "Communication"}</button>
            <button type="button" onClick={() => openFeatureModal(setToolUsagePanelOpen)} className="rounded-lg border border-emerald-800/70 px-2.5 py-2 text-left text-xs text-emerald-200 hover:bg-emerald-950/40">{toolUsagePanelOpen ? "Close Tools" : "Use Tools"}</button>
            <button type="button" onClick={() => openFeatureModal(setSelfImprovementPanelOpen)} className="rounded-lg border border-emerald-800/70 px-2.5 py-2 text-left text-xs text-emerald-200 hover:bg-emerald-950/40">{selfImprovementPanelOpen ? "Close Evolution" : "Evolve Aether"}</button>
            <button type="button" onClick={() => openFeatureModal(setDecisionPanelOpen)} className="rounded-lg border border-emerald-800/70 px-2.5 py-2 text-left text-xs text-emerald-200 hover:bg-emerald-950/40">{decisionPanelOpen ? "Close Decision" : "Decision"}</button>
            <button type="button" onClick={() => openFeatureModal(setResearchPanelOpen)} className="rounded-lg border border-emerald-800/70 px-2.5 py-2 text-left text-xs text-emerald-200 hover:bg-emerald-950/40">{researchPanelOpen ? "Close Research" : "Research"}</button>
            <button type="button" onClick={() => openFeatureModal(setIdeaPanelOpen)} className="rounded-lg border border-emerald-800/70 px-2.5 py-2 text-left text-xs text-emerald-200 hover:bg-emerald-950/40">
              {ideaPanelOpen ? "Close Ideas" : "Generate Ideas"}
            </button>
          </div>
              <div className="chat-input-category-tabs flex flex-wrap gap-1.5 pb-2" role="group" aria-label="Input categories">
                {[
                  { id: "media", label: "Media" },
                  { id: "documents", label: "Documents" },
                  { id: "developer", label: "Developer" },
                  { id: "external", label: "External" },
                  { id: "data", label: "Data" },
                ].map((category) => (
                  <button key={category.id} type="button" aria-pressed={activeInputCategory === category.id}
                    onClick={() => setActiveInputCategory(category.id)}
                    className={`chat-input-category-tab shrink-0 rounded-lg px-3 py-2 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${activeInputCategory === category.id ? "bg-emerald-700 text-white" : "bg-gray-800 text-gray-400 hover:text-white"}`}>
                    {category.label}
                  </button>
                ))}
              </div>
              {(() => {
                const options = {
                  media: [
                    ["Images", "Photos and image files"], ["Camera photo", "Take a photo"],
                    ["Microphone live audio", "Live microphone stream"], ["Record audio", "Record an audio clip"],
                    ["Audio files", "Audio uploads"], ["Screen recording", "Screen capture"],
                    ["Screen sharing", "Share your screen"], ["Video files", "Video uploads"],
                    ["GIF animation analysis", "Animated GIF"], ["Live camera video", "Camera stream"],
                  ],
                  documents: [
                    ["PDF / Scanned PDF (OCR)", "PDF, including scanned pages"], ["Word (DOCX)", "Word documents"],
                    ["RTF", "Rich Text Format"], ["ODT", "OpenDocument Text"], ["ODS", "OpenDocument Spreadsheet"],
                    ["Markdown (MD)", "Markdown files"], ["LOG", "Log files"], ["YAML / YML", "YAML files"],
                    ["SQL", "SQL scripts"], ["LaTeX (TEX)", "LaTeX source"], ["TXT file", "Plain-text file"], ["HTML / XHTML", "Web documents"], ["EPUB eBook", "eBook file"],
                    ["MHTML web archive", "Saved webpage archive"], ["EML email", "Email message"],
                    ["Outlook MSG email", "Outlook message"], ["Outlook PST mailbox", "Outlook mailbox archive"],
                    ["MBOX mailbox", "Mailbox archive"], ["CSV / XLSX / ODS", "Spreadsheet files"],
                    ["PowerPoint (PPTX)", "Presentation slides"],
                  ],
                  developer: [
                    ["GitHub repository URL", "Repository URL"], ["Git repository ZIP", "Repository archive"],
                    ["Multiple folder upload", "Project folders"], ["Source code files", "Code files"],
                    ["Dockerfile", "Docker build file"], ["Docker Compose", "Compose configuration"],
                    ["Configuration files", "ENV example, TOML, INI"], ["Database dump files", "SQL / SQLite dumps"],
                    ["Postman API Collection", "Postman JSON"], ["OpenAPI / Swagger", "API specification"],
                  ],
                  external: [
                    ["Google Drive", "Cloud files"], ["OneDrive", "Microsoft cloud files"],
                    ["Dropbox", "Dropbox files"], ["GitHub Connector", "Connected repositories"],
                    ["Cloud storage files", "Other cloud files"], ["Public webpage URL", "HTTPS webpage"],
                    ["YouTube URL / Video", "Video link"],
                  ],
                  data: [
                    ["JSON / XML API response", "Structured API data"], ["Database connection", "Connect a database"],
                    ["CSV data", "CSV files"], ["Excel multiple sheets", "Excel workbooks"],
                    ["ZIP / TAR / GZ archives", "ZIP, TAR, TGZ and GZ files (RAR and 7z are not supported yet)"], ["Clipboard Rich Text / HTML", "Formatted clipboard content"],
                  ],
                };
                const visibleOptions = options[activeInputCategory].filter(([label, description]) =>
                  (label + " " + description).toLowerCase().includes(inputOptionSearch.trim().toLowerCase())
                );
                return (
                  <>
                    <label className="mb-2 block">
                      <span className="sr-only">Search input types</span>
                      <div className="chat-input-search flex items-center gap-2 rounded-lg border border-gray-700 bg-gray-950 px-3 focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-500/20">
                        <span aria-hidden="true" className="text-gray-500">⌕</span>
                        <input type="search" value={inputOptionSearch} onChange={(event) => setInputOptionSearch(event.target.value)}
                          placeholder="Search input types..." aria-label="Search input types"
                          className="chat-input-search-field min-w-0 flex-1 bg-transparent py-2 text-xs text-gray-200 outline-none placeholder:text-gray-500" />
                        {inputOptionSearch && (
                          <button type="button" onClick={() => setInputOptionSearch("")}
                            className="rounded px-2 py-1 text-xs text-gray-400 hover:bg-gray-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                            aria-label="Clear input type search">Clear</button>
                        )}
                      </div>
                    </label>
                    <div className="chat-input-option-grid grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {visibleOptions.map(([label, description]) => {
                      const selected = selectedInputOption === label;
                      return (
                        <button key={label} type="button" title={description} aria-pressed={selected}
                          onClick={() => {
                            const actions = {
                              "Images": () => imageInputRef.current?.click(),
                              "Camera photo": () => openCamera(),
                              "Record audio": () => toggleAudioRecording(),
                              "Screen recording": () => setScreenInputOpen(true),
                              "Screen sharing": () => setScreenInputOpen(true),
                              "Audio files": () => audioInputRef.current?.click(),
                              "Video files": () => videoInputRef.current?.click(),
                              "PDF / Scanned PDF (OCR)": () => documentInputRef.current?.click(),
                              "Word (DOCX)": () => documentInputRef.current?.click(),
                              "RTF": () => documentInputRef.current?.click(),
                              "ODT": () => documentInputRef.current?.click(),
                              "ODS": () => spreadsheetInputRef.current?.click(),
                              "Markdown (MD)": () => setSelectedInputOption("Markdown (MD)"),
                              "LOG": () => documentInputRef.current?.click(),
                              "YAML / YML": () => documentInputRef.current?.click(),
                              "SQL": () => documentInputRef.current?.click(),
                              "LaTeX (TEX)": () => documentInputRef.current?.click(),
                              "HTML / XHTML": () => htmlDocumentInputRef.current?.click(),
                              "EPUB eBook": () => ebookInputRef.current?.click(),
                              "MHTML web archive": () => mhtmlInputRef.current?.click(),
                              "EML email": () => emailInputRef.current?.click(),
                              "Outlook MSG email": () => outlookMsgInputRef.current?.click(),
                              "Outlook PST mailbox": () => pstInputRef.current?.click(),
                              "MBOX mailbox": () => mboxInputRef.current?.click(),
                              "CSV / XLSX / ODS": () => spreadsheetInputRef.current?.click(),
                              "PowerPoint (PPTX)": () => presentationInputRef.current?.click(),
                              "Git repository ZIP": () => developerProjectInputRef.current?.click(),
                              "Source code files": () => developerFilesInputRef.current?.click(),
                              "Multiple folder upload": () => developerFolderInputRef.current?.click(),
                              "CSV data": () => spreadsheetInputRef.current?.click(),
                              "JSON / XML API response": () => structuredDataInputRef.current?.click(),
                              "Public webpage URL": () => setSelectedInputOption("Public webpage URL"),
                            };
                            if (actions[label]) {
                              setInputPickerOpen(false);
                              actions[label]();
                            } else {
                              setSelectedInputOption(label);
                            }
                          }}
                          className={`chat-input-option-card min-h-11 min-w-0 rounded-lg border px-3 py-2.5 text-left text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${selected ? "is-selected border-emerald-500 bg-emerald-950/40 text-emerald-200" : "border-gray-700 bg-gray-950/40 text-gray-300 hover:border-gray-500 hover:bg-gray-800"}`}>
                          <span className="block truncate font-medium">{label}</span>
                          <span className="mt-0.5 block truncate text-[10px] text-gray-500">{description}</span>
                        </button>
                      );
                    })}
                    {visibleOptions.length === 0 && <p className="col-span-full rounded-lg border border-dashed border-gray-700 p-4 text-center text-xs text-gray-500">No input types match your search.</p>}
                    </div>
                  </>
                );
              })()}
              </div>
              </section>
            </div>
          ), document.body)}
          {selectedInputOption === "TXT file" ? (
                <TxtInputEnvironment value={selectedTxt} onChange={setSelectedTxt} disabled={loading} onError={setError} />
              ) : selectedInputOption === "Markdown (MD)" ? (
                <MarkdownInputEnvironment value={selectedMarkdown} onChange={setSelectedMarkdown} disabled={loading} onError={setError} />
              ) : selectedInputOption === "RTF" ? (
                <RtfInputEnvironment value={selectedRtf} onChange={setSelectedRtf} disabled={loading} onError={setError} />
              ) : selectedInputOption === "ODT" ? (
                <OdtInputEnvironment value={selectedOdt} onChange={setSelectedOdt} disabled={loading} onError={setError} />
              ) : ["LOG", "YAML / YML", "SQL", "LaTeX (TEX)"].includes(selectedInputOption) ? (
                <PlainTextDocumentInputEnvironment format={selectedInputOption} value={selectedPlainTextDocument} onChange={setSelectedPlainTextDocument} disabled={loading} onError={setError} />
              ) : selectedInputOption === "Public webpage URL" ? (
                <div className="mt-2 flex items-center gap-2 rounded-lg border border-emerald-800/60 bg-emerald-950/20 px-2.5 py-2">
                  <span aria-hidden="true" className="text-emerald-400">🌐</span>
                  <input
                    type="url"
                    value={websiteUrl}
                    onChange={(event) => setWebsiteUrl(event.target.value)}
                    placeholder="Paste a public HTTPS website URL"
                    maxLength={2048}
                    disabled={loading}
                    aria-label="Website URL to analyze"
                    className="min-w-0 flex-1 bg-transparent py-1 text-xs text-gray-200 outline-none placeholder:text-gray-500 disabled:opacity-50"
                  />
                  {websiteUrl && (
                    <button type="button" onClick={() => setWebsiteUrl("")} disabled={loading}
                      aria-label="Clear website URL" className="px-2 text-gray-400 hover:text-white">×</button>
                  )}
                </div>
              ) : selectedInputOption ? (
                <p className="mt-2 rounded-md bg-amber-950/20 px-2.5 py-2 text-[11px] text-amber-200/80">
                  {selectedInputOption} — its dedicated input and processing connection will be added in a later step.
                </p>
              ) : null}
          {knowledgePanelOpen && <ChatFeatureModal label="Knowledge structuring" onClose={() => setKnowledgePanelOpen(false)}><KnowledgeStructuringPanel onClose={() => setKnowledgePanelOpen(false)} sources={knowledgeSources} /></ChatFeatureModal>}
          {ideaPanelOpen && <ChatFeatureModal label="Idea generation" onClose={() => setIdeaPanelOpen(false)}><IdeaGenerationPanel onClose={() => setIdeaPanelOpen(false)} initialPrompt={input} /></ChatFeatureModal>}
          {problemSolvingPanelOpen && <ChatFeatureModal label="Problem solving" onClose={() => setProblemSolvingPanelOpen(false)}><ProblemSolvingPanel onClose={() => setProblemSolvingPanelOpen(false)} initialProblem={input} /></ChatFeatureModal>}
          {researchPanelOpen && <ChatFeatureModal label="Research" onClose={() => setResearchPanelOpen(false)}><ResearchPanel onClose={() => setResearchPanelOpen(false)} initialQuestion={input} /></ChatFeatureModal>}
          {decisionPanelOpen && <ChatFeatureModal label="Decision support" onClose={() => setDecisionPanelOpen(false)}><DecisionPanel onClose={() => setDecisionPanelOpen(false)} initialQuestion={input} /></ChatFeatureModal>}
          {goalPlanningPanelOpen && <ChatFeatureModal label="Goal planning" onClose={() => setGoalPlanningPanelOpen(false)}><GoalPlanningPanel onClose={() => setGoalPlanningPanelOpen(false)} initialGoal={input} onPlanCreated={setActiveGoalPlan} /></ChatFeatureModal>}
          {progressTrackingPanelOpen && <ChatFeatureModal label="Progress tracking" onClose={() => setProgressTrackingPanelOpen(false)}><ProgressTrackingPanel onClose={() => setProgressTrackingPanelOpen(false)} initialPlan={activeGoalPlan} /></ChatFeatureModal>}
          {communicationPanelOpen && <ChatFeatureModal label="Communication" onClose={() => setCommunicationPanelOpen(false)}><CommunicationPanel onClose={() => setCommunicationPanelOpen(false)} initialPurpose={input} /></ChatFeatureModal>}
          {toolUsagePanelOpen && <ChatFeatureModal label="Tool usage" onClose={() => setToolUsagePanelOpen(false)}><ToolUsagePanel onClose={() => setToolUsagePanelOpen(false)} initialTask={input} /></ChatFeatureModal>}
          {selfImprovementPanelOpen && <ChatFeatureModal label="Aether evolution" onClose={() => setSelfImprovementPanelOpen(false)}><SelfImprovementPanel onClose={() => setSelfImprovementPanelOpen(false)} /></ChatFeatureModal>}
          <div className="mx-auto w-full max-w-5xl px-2 sm:px-0">
            <GitHubRepositorySelector onUseInChat={(repositoryContext) => setInput(repositoryContext)} />
          </div>
          <form
            onSubmit={handleSendMessage}
            className="chat-composer-wrap chat-composer-panel mx-auto flex w-full min-w-0 max-w-5xl flex-col gap-2 rounded-2xl border p-2 shadow-lg transition focus-within:border-emerald-600/70 focus-within:ring-2 focus-within:ring-emerald-500/10 sm:gap-1 sm:p-3"
          >
            <input ref={imageInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple onChange={handleImageSelection} className="hidden" aria-label="Choose images" />
            <input ref={outlookMsgInputRef} type="file" accept=".msg,application/vnd.ms-outlook" onChange={handleOutlookMsgSelection} className="hidden" aria-label="Choose Outlook MSG email" />
            <input ref={pstInputRef} type="file" accept=".pst,application/vnd.ms-outlook-pst" onChange={handlePstSelection} className="hidden" aria-label="Choose Outlook PST mailbox archive" />
            <input ref={mboxInputRef} type="file" accept=".mbox,.mbx,application/mbox" onChange={handleMboxSelection} className="hidden" aria-label="Choose MBOX mailbox archive" />
            <input ref={emailInputRef} type="file" accept=".eml,message/rfc822" onChange={handleEmailSelection} className="hidden" aria-label="Choose EML email" />
            <input ref={mhtmlInputRef} type="file" accept=".mhtml,.mht,application/x-mimearchive" onChange={handleMhtmlSelection} className="hidden" aria-label="Choose MHTML web archive" />
            <input ref={ebookInputRef} type="file" accept=".epub,application/epub+zip" onChange={handleEbookSelection} className="hidden" aria-label="Choose EPUB eBook" />
            <input ref={htmlDocumentInputRef} type="file" accept=".html,.htm,.xhtml,text/html,application/xhtml+xml" multiple onChange={handleHtmlDocumentSelection} className="hidden" aria-label="Choose HTML web documents" />
            <input ref={documentInputRef} type="file" accept=".pdf,.doc,.docx,.odt,.txt,.rtf,.md,.log,.yaml,.yml,.sql,.tex,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.oasis.opendocument.text,text/plain,application/rtf" multiple onChange={handleDocumentSelection} className="hidden" aria-label="Choose documents" />
            <input ref={spreadsheetInputRef} type="file" accept=".csv,.xlsx,.ods,text/csv,application/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.oasis.opendocument.spreadsheet" multiple onChange={handleSpreadsheetSelection} className="hidden" aria-label="Choose spreadsheets" />
            <input ref={presentationInputRef} type="file" accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation" onChange={handlePresentationSelection} className="hidden" aria-label="Choose PowerPoint presentation" />
            <input ref={structuredDataInputRef} type="file" accept=".json,.xml,application/json,text/xml,application/xml" multiple onChange={handleStructuredDataSelection} className="hidden" aria-label="Choose JSON or XML structured data files" />
            <input ref={developerProjectInputRef} type="file" accept=".zip,.tar,.tar.gz,.tgz,.gz,.rar,.7z,application/zip,application/x-tar,application/gzip,application/vnd.rar,application/x-7z-compressed" onChange={handleDeveloperProjectSelection} className="hidden" aria-label="Choose developer project archive" />
            <input ref={developerFolderInputRef} type="file" webkitdirectory="" directory="" multiple onChange={handleDeveloperFilesSelection} className="hidden" aria-label="Choose developer project folder" />
            <input ref={developerFilesInputRef} type="file" multiple accept=".js,.jsx,.ts,.tsx,.py,.java,.c,.cpp,.cs,.go,.rs,.php,.rb,.html,.css,.scss,.vue,.svelte,.json,.xml,.yaml,.yml,.toml,.ini,.sql,.prisma,.graphql,.sh,.ps1,.bat,.md,.mdx,.txt,.gitignore,.dockerignore,.properties,.gradle,.kt,.swift,.dart,.ipynb,Dockerfile,Makefile" onChange={handleDeveloperFilesSelection} className="hidden" aria-label="Choose developer source files" />
            <input ref={audioInputRef} type="file" accept="audio/webm,audio/mp4,audio/mpeg,audio/wav,audio/x-wav,audio/ogg,audio/aac,audio/flac" onChange={handleAudioSelection} className="hidden" aria-label="Choose audio file" />
            <input ref={videoInputRef} type="file" accept="video/mp4,video/webm,video/quicktime,video/x-msvideo,video/x-matroska" onChange={handleVideoSelection} className="hidden" aria-label="Choose video file" />
            <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" onChange={handleImageSelection} className="hidden" aria-label="Take a photo" />
            <TextMessageInputEnvironment
              value={input}
              onChange={setInput}
              inputRef={inputRef}
              onPaste={handleImagePaste}
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" &&
                  !event.shiftKey &&
                  !event.nativeEvent.isComposing
                ) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
              placeholder={selectedProfile
                ? `Message ${selectedProfile.name}...`
                : "Message your AI assistant..."}
              disabled={loading}
              maxLength={120_000}
            />
            {audioRecording && (
              <section className="chat-audio-recording-panel mb-2 flex w-full min-w-0 flex-wrap items-center gap-3 rounded-2xl border border-emerald-700/40 bg-gradient-to-r from-emerald-950/70 via-gray-900 to-gray-950 px-3 py-3 shadow-[0_12px_34px_rgba(5,150,105,0.12)] sm:px-4" aria-label="Audio recording controls">
                <span className={`chat-audio-recording-indicator ${audioRecordingPaused ? "is-paused" : ""}`} aria-hidden="true" />
                <div className="min-w-[5.2rem]">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-300">{audioRecordingPaused ? "Paused" : "Recording"}</p>
                  <p className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-white" aria-live="off">
                    {String(Math.floor(audioRecordingElapsed / 60)).padStart(2, "0")}:{String(audioRecordingElapsed % 60).padStart(2, "0")}
                  </p>
                </div>
                <div className={`chat-audio-waveform flex h-10 min-w-[7rem] flex-1 items-center justify-center gap-[3px] overflow-hidden rounded-xl px-2 ${audioRecordingPaused ? "is-paused" : ""}`} aria-label={audioRecordingPaused ? "Waveform paused" : "Audio waveform animation"} role="img">
                  {Array.from({ length: 32 }, (_, index) => <span key={index} />)}
                </div>
                <div className="ml-auto flex shrink-0 items-center gap-2">
                  <button type="button" onClick={toggleAudioRecordingPause} disabled={!audioRecording || loading}
                    aria-label={audioRecordingPaused ? "Resume audio recording" : "Pause audio recording"}
                    title={audioRecordingPaused ? "Resume recording" : "Pause recording"}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-600/50 bg-emerald-900/50 text-emerald-200 transition hover:bg-emerald-800/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400">
                    {audioRecordingPaused ? <Play size={16} fill="currentColor" aria-hidden="true" /> : <Pause size={16} fill="currentColor" aria-hidden="true" />}
                  </button>
                  <button type="button" onClick={toggleAudioRecording} disabled={!audioRecording || loading}
                    aria-label="Stop and attach audio recording" title="Finish recording"
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-rose-500/40 bg-rose-600/15 px-3 text-xs font-semibold text-rose-200 transition hover:bg-rose-600/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400">
                    <Square size={13} fill="currentColor" aria-hidden="true" /> Stop
                  </button>
                </div>
              </section>
            )}
            <div className="chat-composer-toolbar flex w-full min-w-0 flex-wrap items-center gap-2 border-t border-gray-700/60 pt-2">
              <button type="button" onClick={() => setInputPickerOpen((open) => !open)} disabled={loading}
                aria-expanded={inputPickerOpen} aria-controls="chat-input-options" title="Attach files and open more options"
                aria-label={inputPickerOpen ? "Close file and tool options" : "Attach files or open tools"} className="chat-composer-action chat-composer-attach">
                {inputPickerOpen ? <X aria-hidden="true" size={18} strokeWidth={2} /> : <Paperclip aria-hidden="true" size={18} strokeWidth={2} />}
              </button>
              <GitHubRepositoryModal onUseInChat={(repositoryContext) => setInput(repositoryContext)} disabled={loading} />
              <div className="ml-auto flex items-center gap-2">
                <button type="button" onClick={() => setAudioWorkspaceOpen(true)} disabled={loading || audioRecording}
                  title="Open audio workspace" aria-label="Open audio workspace"
                  className="chat-composer-action inline-flex items-center gap-2 px-3 text-xs font-semibold text-emerald-300">
                  <Headphones aria-hidden="true" size={17} /> <span className="hidden sm:inline">Audio workspace</span>
                </button>
                <button
                  type="button"
                  onClick={toggleAudioRecording}
                  disabled={loading || voiceListening}
                  aria-pressed={audioRecording}
                  title={audioRecording ? "Stop audio recording" : "Record audio"}
                  aria-label={audioRecording ? "Stop audio recording" : "Record audio"}
                  className={`chat-composer-action chat-composer-record ${audioRecording ? "is-listening" : ""}`}
                >
                  {audioRecording ? <Square aria-hidden="true" size={15} fill="currentColor" /> : <Mic aria-hidden="true" size={18} strokeWidth={2} />}
                </button>
                <button
                  type="button"
                  onClick={toggleVoiceInput}
                  disabled={loading || audioRecording}
                  aria-pressed={voiceListening}
                  title={voiceListening ? "Stop voice input" : "Start voice input"}
                  aria-label={voiceListening ? "Stop voice input" : "Start voice input"}
                  className={`chat-composer-action chat-composer-voice ${voiceListening ? "is-listening" : ""}`}
                >
                  {voiceListening ? <Square aria-hidden="true" size={15} fill="currentColor" /> : <Mic aria-hidden="true" size={18} strokeWidth={2} />}
                </button>
                <button
                  type="submit"
                  aria-label={loading ? "Sending message" : "Send message"}
                  aria-busy={loading}
                  disabled={loading || audioRecording || (!input.trim() && selectedImages.length === 0 && selectedDocuments.length === 0 && !selectedTxt && !selectedMarkdown && !selectedPlainTextDocument && !selectedRtf && !selectedOdt && selectedHtmlDocuments.length === 0 && !selectedEbook && !selectedMhtml && !selectedEmail && !selectedOutlookMsg && !selectedPst && !selectedMbox && selectedSpreadsheets.length === 0 && selectedStructuredData.length === 0 && !selectedPresentation && !selectedDeveloperProject && selectedDeveloperFiles.length === 0 && !selectedAudio && !selectedVideo && !websiteUrl.trim())}
                  className="chat-send-button min-h-11 min-w-20 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-gray-950 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span className="inline-flex items-center justify-center gap-2">{loading ? <><LoaderCircle aria-hidden="true" size={16} className="animate-spin" /><span>Sending…</span></> : <><Send aria-hidden="true" size={16} strokeWidth={2} /><span>Send</span></>}</span>
                </button>
              </div>
            </div>
            <p className="hidden px-2 pb-1 text-[10px] text-gray-500 sm:block">Enter to send · Shift+Enter for a new line</p>
          </form>

          {audioWorkspaceOpen && typeof document !== "undefined" && createPortal((
            <div className="chat-audio-workspace fixed inset-0 z-[10001] flex h-[100dvh] w-screen flex-col overflow-hidden bg-[#06130f] text-white" role="dialog" aria-modal="true" aria-labelledby="audio-workspace-title">
              <header className="flex shrink-0 items-center justify-between gap-3 border-b border-emerald-900/70 bg-[#091b15]/95 px-4 py-3 sm:px-7 sm:py-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 shadow-[0_0_28px_rgba(16,185,129,0.12)]"><Headphones size={21} aria-hidden="true" /></span>
                  <div className="min-w-0"><h2 id="audio-workspace-title" className="truncate text-base font-semibold sm:text-lg">Aether Audio Workspace</h2><p className="text-xs text-emerald-100/55">Record, preview and prepare audio input</p></div>
                </div>
                <button type="button" onClick={() => setAudioWorkspaceOpen(false)} aria-label="Close audio workspace" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-gray-300 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"><X size={19} aria-hidden="true" /></button>
              </header>
              <main className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 sm:p-6 lg:grid-cols-[minmax(250px,0.72fr)_minmax(0,1.6fr)] lg:gap-6 lg:p-8">
                <section className="flex flex-col gap-4">
                  <div className="rounded-3xl border border-emerald-800/50 bg-gradient-to-br from-emerald-950/80 via-[#0b2119] to-[#0a1511] p-5 shadow-[0_20px_60px_rgba(0,0,0,0.24)] sm:p-6">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-emerald-300/80">Capture audio</p>
                    <div className="my-7 flex items-center justify-center">
                      <button type="button" onClick={toggleAudioRecording} disabled={loading || voiceListening}
                        aria-label={audioRecording ? "Stop audio recording" : "Start audio recording"}
                        className={`relative flex h-28 w-28 items-center justify-center rounded-full border text-white shadow-[0_18px_45px_rgba(0,0,0,0.35)] transition duration-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-400/40 disabled:cursor-not-allowed disabled:opacity-40 ${audioRecording ? "border-rose-300/60 bg-gradient-to-br from-rose-500 to-rose-800" : "border-emerald-300/40 bg-gradient-to-br from-emerald-400 via-emerald-600 to-emerald-900 hover:-translate-y-1 hover:shadow-[0_20px_55px_rgba(16,185,129,0.28)]"}`}>
                        {audioRecording ? <Square size={27} fill="currentColor" aria-hidden="true" /> : <Mic size={34} aria-hidden="true" />}
                        <span className="absolute -inset-2 rounded-full border border-emerald-300/20" aria-hidden="true" />
                      </button>
                    </div>
                    <p className="text-center text-sm font-semibold">{audioRecording ? (audioRecordingPaused ? "Recording paused" : "Recording in progress") : "Ready to record"}</p>
                    <p className="mt-1 text-center font-mono text-2xl tabular-nums text-emerald-200">{String(Math.floor(audioRecordingElapsed / 60)).padStart(2, "0")}:{String(audioRecordingElapsed % 60).padStart(2, "0")}</p>
                    <div className={`chat-audio-waveform mt-5 flex h-12 items-center justify-center gap-[3px] rounded-xl px-3 ${audioRecordingPaused || !audioRecording ? "is-paused" : ""}`} aria-label="Audio waveform animation" role="img">
                      {Array.from({ length: 36 }, (_, index) => <span key={index} />)}
                    </div>
                    {audioRecording && <div className="mt-4 flex justify-center gap-2">
                      <button type="button" onClick={toggleAudioRecordingPause} className="rounded-xl border border-emerald-500/40 bg-emerald-900/40 px-4 py-2 text-xs font-semibold text-emerald-100 hover:bg-emerald-800/60">{audioRecordingPaused ? "Resume" : "Pause"}</button>
                      <button type="button" onClick={toggleAudioRecording} className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-900/60">Stop recording</button>
                    </div>}
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4">
                    <h3 className="text-sm font-semibold text-gray-100">Add existing audio</h3>
                    <p className="mt-1 text-xs leading-5 text-gray-400">Choose an audio file from this device to preview and attach it to your chat.</p>
                    <button type="button" onClick={() => audioInputRef.current?.click()} className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-500/20"><Paperclip size={16} aria-hidden="true" /> Choose audio file</button>
                  </div>
                </section>
                <section className="flex min-h-[300px] min-w-0 flex-col gap-4 rounded-3xl border border-white/10 bg-white/[0.035] p-4 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-sm font-semibold">Audio preview</h3><p className="mt-1 text-xs text-gray-400">Review the selected recording before sending it.</p></div>{selectedAudio && <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[10px] font-semibold text-emerald-300">Audio attached</span>}</div>
                  {selectedAudio ? <AudioInputEnvironment item={selectedAudio} /> : <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-black/10 px-5 py-12 text-center"><span className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-300"><Headphones size={28} aria-hidden="true" /></span><p className="text-sm font-medium text-gray-200">No audio selected yet</p><p className="mt-2 max-w-sm text-xs leading-5 text-gray-500">Record a new clip or choose an existing audio file. Your selected audio will appear here for playback.</p></div>}
                  <div className="mt-auto flex flex-wrap justify-end gap-2 border-t border-white/10 pt-4">
                    <button type="button" onClick={() => setAudioWorkspaceOpen(false)} className="min-h-11 rounded-xl border border-white/10 px-4 text-sm text-gray-300 hover:bg-white/5">Close workspace</button>
                    <button type="button" onClick={() => setAudioWorkspaceOpen(false)} disabled={!selectedAudio || audioRecording} className="min-h-11 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white shadow-lg shadow-emerald-950/40 transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40">Use audio in chat</button>
                  </div>
                </section>
              <section className="lg:col-span-2"><LiveAudioPanel /></section>
              </main>
            </div>
          ), document.body)}
          {selectedAttachmentPreview && typeof document !== "undefined" && createPortal((
            <div className="chat-attachment-preview-overlay fixed inset-0 z-[100] flex h-[100dvh] w-screen items-stretch justify-stretch bg-black/90 p-0" role="dialog" aria-modal="true" aria-labelledby="attachment-preview-title" onClick={(event) => { if (event.target === event.currentTarget) closeSelectedAttachmentPreview(); }}>
              <section
                ref={attachmentPreviewDialogRef}
                onKeyDown={(event) => {
                  if (event.key !== "Tab") return;
                  const focusable = attachmentPreviewDialogRef.current?.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])');
                  if (!focusable?.length) return;
                  const first = focusable[0];
                  const last = focusable[focusable.length - 1];
                  if (event.shiftKey && document.activeElement === first) {
                    event.preventDefault();
                    last.focus();
                  } else if (!event.shiftKey && document.activeElement === last) {
                    event.preventDefault();
                    first.focus();
                  }
                }}
                className="chat-attachment-preview-dialog flex h-[100dvh] max-h-none min-h-0 w-full max-w-none flex-col overflow-hidden rounded-none border-0 bg-gray-950 shadow-2xl"
              >
                <header className="chat-attachment-preview-header flex min-w-0 shrink-0 items-center justify-between gap-2 border-b border-gray-800 p-3 sm:gap-3 sm:p-4">
                  <h2 id="attachment-preview-title" className="min-w-0 truncate text-sm font-medium text-gray-200">{selectedAttachmentPreview.fileName || "Attachment preview"}</h2>
                  <button ref={attachmentPreviewCloseButtonRef} type="button" onClick={closeSelectedAttachmentPreview} aria-label="Close preview" className="inline-flex h-11 min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg px-3 py-2 text-lg leading-none text-gray-400 hover:bg-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">×</button>
                </header>
                <div className="chat-attachment-preview-content min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain p-3 sm:p-4">
                  {Array.isArray(selectedAttachmentPreview.availableVersions) && selectedAttachmentPreview.availableVersions.length > 1 && (
                    <section className="mb-3 rounded-xl border border-gray-800 bg-gray-900/70 p-3">
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-gray-200">Stored file versions</p>
                        <span className="text-[10px] text-gray-500">{selectedAttachmentPreview.availableVersions.length} versions</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {selectedAttachmentPreview.availableVersions.map((version) => (
                          <div key={version.id} className="flex flex-wrap items-center gap-1 rounded-lg border border-gray-800 p-1">
                            <button
                              type="button"
                              disabled={Boolean(storageFileBusy)}
                              onClick={() => void openServerStorageAttachment(version, "preview")}
                              className={`rounded-md px-2 py-1.5 text-xs ${version.id === selectedAttachmentPreview.storageReference?.id ? "bg-emerald-950/50 text-emerald-200" : "text-gray-300 hover:bg-gray-800"}`}
                            >
                              v{Number(version.versionNumber) || 1}
                            </button>
                            <button type="button" disabled={Boolean(storageFileBusy)} onClick={() => void openServerStorageAttachment(version, "download")} className="rounded-md px-2 py-1.5 text-[10px] text-gray-400 hover:bg-gray-800 disabled:opacity-40">Download</button>
                            <button type="button" disabled={Boolean(storageFileBusy)} onClick={() => void restoreStoredFileVersion(version)} className="rounded-md border border-emerald-800 px-2 py-1.5 text-[10px] text-emerald-300 hover:bg-emerald-950/50 disabled:opacity-40">Restore</button>
                            <button type="button" disabled={Boolean(storageFileBusy)} onClick={() => void selectVersionForComparison(version)} className={`rounded-md border px-2 py-1.5 text-[10px] disabled:opacity-40 ${versionCompareAnchor?.id === version.id ? "border-sky-500 text-sky-200" : "border-gray-700 text-gray-400 hover:bg-gray-800"}`}>{versionCompareAnchor?.id === version.id ? "Selected" : "Compare"}</button>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}
                  {versionComparison && <ChatFeatureModal label="Version comparison" onClose={() => setVersionComparison(null)}><VersionComparison left={versionComparison.left} right={versionComparison.right} onClose={() => setVersionComparison(null)} /></ChatFeatureModal>}
                  <AttachmentPreviewContent
                    key={selectedAttachmentPreview.storageReference?.id || selectedAttachmentPreview.fileName}
                    item={selectedAttachmentPreview}
                    onReplace={selectedHtmlDocuments.includes(selectedAttachmentPreview) || /\.(html?|xhtml)$/i.test(selectedAttachmentPreview.fileName || "")
                      ? (replacement) => {
                        const storageReference = selectedAttachmentPreview.storageReference || null;
                        const nextVersion = {
                          ...replacement,
                          storageReference,
                          storageDirectory: "documents/text",
                          versionGroupId: selectedAttachmentPreview.versionGroupId || globalThis.crypto?.randomUUID?.() || null,
                          versionNumber: storageReference
                            ? Math.max(0, ...(selectedAttachmentPreview.availableVersions || []).map((version) => Number(version.versionNumber) || 1)) + 1
                            : (Number(selectedAttachmentPreview.versionNumber) || 1),
                          parentStorageFileId: storageReference?.id || selectedAttachmentPreview.parentStorageFileId || null,
                        };
                        setSelectedHtmlDocuments((current) => current.some((document) => document === selectedAttachmentPreview) ? current.map((document) => document === selectedAttachmentPreview ? nextVersion : document) : [...current, nextVersion]);
                        setSelectedAttachmentPreview(nextVersion);
                      }
                      : selectedStructuredData.includes(selectedAttachmentPreview) || /\.(json|xml)$/i.test(selectedAttachmentPreview.fileName || "")
                        ? (replacement) => {
                          const storageReference = selectedAttachmentPreview.storageReference || null;
                          const nextVersion = {
                            ...replacement,
                            storageReference,
                            storageDirectory: "documents/text",
                            versionGroupId: selectedAttachmentPreview.versionGroupId || globalThis.crypto?.randomUUID?.() || null,
                            versionNumber: storageReference
                              ? Math.max(0, ...(selectedAttachmentPreview.availableVersions || []).map((version) => Number(version.versionNumber) || 1)) + 1
                              : (Number(selectedAttachmentPreview.versionNumber) || 1),
                            parentStorageFileId: storageReference?.id || selectedAttachmentPreview.parentStorageFileId || null,
                          };
                          setSelectedStructuredData((current) => current.some((file) => file === selectedAttachmentPreview) ? current.map((file) => file === selectedAttachmentPreview ? nextVersion : file) : [...current, nextVersion]);
                          setSelectedAttachmentPreview(nextVersion);
                        }
                      : selectedDeveloperFiles.includes(selectedAttachmentPreview) || /\.(js|jsx|mjs|cjs|ts|tsx|py|java|c|h|cpp|hpp|cs|go|rs|php|rb|css|scss|vue|svelte|sh|bash|ps1|bat|sql|tex|prisma|graphql|toml|ini|md|mdx|txt|log)$/i.test(selectedAttachmentPreview.fileName || "")
                        ? (replacement) => {
                          setSelectedDeveloperFiles((current) => current.some((file) => file === selectedAttachmentPreview) ? current.map((file) => file === selectedAttachmentPreview ? replacement : file) : [...current, replacement]);
                          setSelectedAttachmentPreview(replacement);
                        }
                      : selectedAttachmentPreview.storageReference && /\.(rtf|odt)$/i.test(selectedAttachmentPreview.fileName || "") ? (replacement) => {
                      const storageReference = selectedAttachmentPreview.storageReference;
                      const nextVersion = {
                        ...replacement,
                        storageReference,
                        storageDirectory: "documents/text",
                        versionGroupId: selectedAttachmentPreview.versionGroupId || globalThis.crypto?.randomUUID?.() || null,
                        versionNumber: Math.max(0, ...(selectedAttachmentPreview.availableVersions || []).map((version) => Number(version.versionNumber) || 1)) + 1,
                        parentStorageFileId: storageReference?.id || selectedAttachmentPreview.parentStorageFileId || null,
                      };
                      if (/\.rtf$/i.test(nextVersion.fileName || "")) setSelectedRtf(nextVersion);
                      else setSelectedOdt(nextVersion);
                      setSelectedAttachmentPreview(nextVersion);
                    } : selectedSpreadsheets.includes(selectedAttachmentPreview) || /\.(csv|xlsx|ods)$/i.test(selectedAttachmentPreview.fileName || "") ? (replacement) => {
                      const storageReference = selectedAttachmentPreview.storageReference || null;
                      const nextVersion = {
                        ...replacement,
                        storageReference: null,
                        storageDirectory: "documents/spreadsheets",
                        versionGroupId: selectedAttachmentPreview.versionGroupId || globalThis.crypto?.randomUUID?.() || null,
                        versionNumber: storageReference
                          ? Math.max(0, ...(selectedAttachmentPreview.availableVersions || []).map((version) => Number(version.versionNumber) || 1)) + 1
                          : (Number(selectedAttachmentPreview.versionNumber) || 1),
                        parentStorageFileId: storageReference?.id || selectedAttachmentPreview.parentStorageFileId || null,
                      };
                      setSelectedSpreadsheets((current) => current.includes(selectedAttachmentPreview)
                        ? current.map((spreadsheet) => spreadsheet === selectedAttachmentPreview ? nextVersion : spreadsheet)
                        : [...current, nextVersion]);
                      setSelectedAttachmentPreview(nextVersion);
                    } : undefined}
                  />
                </div>
              </section>
            </div>
          ), document.body)}
          {voiceStatus && <p role="status" className="mx-auto mt-2 max-w-3xl text-center text-xs text-gray-400">{voiceStatus}</p>}
        </footer>
      </main>
    </div>
  );
}
