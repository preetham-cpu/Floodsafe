"use client";

import { useEffect, useRef, useState } from "react";
import { Bot, Mic, MicOff, Send, X } from "lucide-react";

type SpeechRecognitionType = {
  lang: string; continuous: boolean; interimResults: boolean;
  start: () => void; stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
};
declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionType;
    webkitSpeechRecognition?: new () => SpeechRecognitionType;
  }
}

const answers: Record<string, { shelter: string; flood: string; emergency: string; fallback: string }> = {
  en: { shelter: "Open the map and route to the nearest shelter. Do not travel through flooded roads.", flood: "Move to higher ground, avoid walking or driving in floodwater, and switch on offline mode if the network is lost.", emergency: "Call 112 for immediate emergency help or 108 for ambulance services.", fallback: "I can help with shelters, flood safety, SOS reports, and emergency contacts." },
  kn: { shelter: "ನಕ್ಷೆಯಲ್ಲಿ ಹತ್ತಿರದ ಆಶ್ರಯಸ್ಥಳಕ್ಕೆ ಮಾರ್ಗ ನೋಡಿ. ಮುಳುಗಿರುವ ರಸ್ತೆಗಳ ಮೂಲಕ ಹೋಗಬೇಡಿ.", flood: "ಎತ್ತರದ ಸ್ಥಳಕ್ಕೆ ಹೋಗಿ, ಪ್ರವಾಹದ ನೀರಿನಲ್ಲಿ ನಡೆದು ಅಥವಾ ವಾಹನ ಓಡಿಸಬೇಡಿ.", emergency: "ತುರ್ತು ಸಹಾಯಕ್ಕೆ 112 ಅಥವಾ ರಕ್ಷಕಾರ್ಥ ವಾಹನಕ್ಕೆ 108 ಕರೆ ಮಾಡಿ.", fallback: "ನಾನು ಆಶ್ರಯ, ಪ್ರವಾಹ ಸುರಕ್ಷತೆ, SOS ಮತ್ತು ತುರ್ತು ಸಂಪರ್ಕಗಳಿಗೆ ಸಹಾಯ ಮಾಡಬಹುದು." },
  hi: { shelter: "मानचित्र में निकटतम आश्रय का मार्ग देखें। बाढ़ वाले रास्तों से न जाएं।", flood: "ऊंचे स्थान पर जाएं और बाढ़ के पानी में पैदल या वाहन से न चलें।", emergency: "तुरंत सहायता के लिए 112 या एम्बुलेंस के लिए 108 पर कॉल करें।", fallback: "मैं आश्रय, बाढ़ सुरक्षा, SOS और आपातकालीन संपर्कों में मदद कर सकता हूं।" },
};

export function AiAssistant() {
  const [open, setOpen] = useState(false);
  const [language, setLanguage] = useState("en");
  const [input, setInput] = useState("");
  const [listening, setListening] = useState(false);
  const [messages, setMessages] = useState<Array<{ role: "bot" | "user"; text: string }>>([
    { role: "bot", text: "How can I help: shelters, flood safety, or emergency numbers?" },
  ]);
  const recognitionRef = useRef<SpeechRecognitionType | null>(null);

  useEffect(() => () => recognitionRef.current?.stop(), []);
  const respond = (text: string) => {
    const normalized = text.toLowerCase();
    const languageAnswers = answers[language] ?? answers.en;
    let answer = languageAnswers.fallback;
    if (/shelter|ಆಶ್ರಯ|आश्रय/.test(normalized)) answer = languageAnswers.shelter;
    else if (/flood|water|ಪ್ರವಾಹ|बाढ़/.test(normalized)) answer = languageAnswers.flood;
    else if (/emergency|ambulance|112|108|ತುರ್ತು|आपात/.test(normalized)) answer = languageAnswers.emergency;
    setMessages((current) => [...current, { role: "user", text }, { role: "bot", text: answer }]);
  };
  const send = () => {
    const text = input.trim();
    if (!text) return;
    setInput(""); respond(text);
  };
  const speak = (text: string) => {
    if (!("speechSynthesis" in window)) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language === "kn" ? "kn-IN" : language === "hi" ? "hi-IN" : "en-IN";
    window.speechSynthesis.speak(utterance);
  };
  const startListening = () => {
    const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!Recognition) { setMessages((current) => [...current, { role: "bot", text: "Voice recognition is not supported by this browser." }]); return; }
    const recognition = new Recognition();
    recognition.lang = language === "kn" ? "kn-IN" : language === "hi" ? "hi-IN" : "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const text = event.results[0]?.[0]?.transcript ?? "";
      if (text) { setInput(text); respond(text); }
    };
    recognition.onerror = () => setListening(false);
    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  };

  return <>
    {open && <section className="ai-chat" aria-label="Flood assistance chatbot">
      <header><div><Bot size={18}/><strong>FloodSafe Assistant</strong></div><button onClick={() => setOpen(false)} aria-label="Close assistant"><X size={18}/></button></header>
      <div className="ai-language"><label>Language<select value={language} onChange={(event) => setLanguage(event.target.value)}><option value="en">English</option><option value="kn">ಕನ್ನಡ (Kannada)</option><option value="hi">हिन्दी (Hindi)</option></select></label></div>
      <div className="ai-messages">{messages.map((message, index) => <div className={`ai-message ${message.role}`} key={index}>{message.text}
        {message.role === "bot" && <button className="ai-speak" onClick={() => speak(message.text)} aria-label="Read response aloud">Listen</button>}
      </div>)}</div>
      <div className="ai-compose"><button className={listening ? "ai-mic listening" : "ai-mic"} onClick={listening ? () => { recognitionRef.current?.stop(); setListening(false); } : startListening} aria-label={listening ? "Stop voice recognition" : "Start voice recognition"}>{listening ? <MicOff size={17}/> : <Mic size={17}/>}</button><input value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") send(); }} placeholder="Ask about shelter or flood safety"/><button className="ai-send" onClick={send} aria-label="Send message"><Send size={17}/></button></div>
    </section>}
    <button className="ai-fab" onClick={() => setOpen((current) => !current)} aria-label="Open FloodSafe assistant"><Bot size={25}/></button>
  </>;
}
