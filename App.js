import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Speech from 'expo-speech';
import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from 'expo-speech-recognition';
import { initLlama } from 'llama.rn';
import { downloadModelFile, isUsableModelFile, MIN_MODEL_SIZE_BYTES } from './modelStorage.mjs';

const MODEL_URL =
  'https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/qwen2.5-0.5b-instruct-q4_k_m.gguf';
const MODEL_FILE = 'qwen2.5-0.5b-instruct-q4_k_m.gguf';
const MODEL_PATH = (FileSystem.documentDirectory || '') + MODEL_FILE;
const MODEL_SIZE = 'প্রায় ৪৯১ MB';

export default function App() {
  const [modelReady, setModelReady] = useState(false);
  const [modelBusy, setModelBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('AI মডেল এখনো লোড হয়নি');
  const [messages, setMessages] = useState([
    { role: 'assistant', content: 'আমি ULTRON। আগে আমার অফলাইন AI মডেলটি প্রস্তুত করো।' },
  ]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [listening, setListening] = useState(false);
  const [speakReplies, setSpeakReplies] = useState(true);
  const contextRef = useRef(null);
  const loadPromiseRef = useRef(null);
  const downloadBusyRef = useRef(false);
  const mountedRef = useRef(true);
  const scrollRef = useRef(null);

  useEffect(() => {
    let alive = true;
    mountedRef.current = true;
    (async () => {
      try {
        const info = await FileSystem.getInfoAsync(MODEL_PATH);
        if (alive && isUsableModelFile(info, MIN_MODEL_SIZE_BYTES)) {
          setStatus('মডেল পাওয়া গেছে — লোড হচ্ছে');
          await loadLocalModel();
        } else if (alive && info.exists) {
          await FileSystem.deleteAsync(MODEL_PATH, { idempotent: true });
          setStatus('আগের মডেল ফাইলটি অসম্পূর্ণ ছিল — আবার ডাউনলোড করো');
        }
      } catch (error) {
        if (alive) setStatus('মডেল পরীক্ষা করা যায়নি');
      }
    })();
    return () => {
      alive = false;
      mountedRef.current = false;
      ExpoSpeechRecognitionModule.stop();
      Speech.stop();
    };
  }, []);

  async function loadLocalModel() {
    if (contextRef.current) {
      if (mountedRef.current) {
        setModelReady(true);
        setStatus('OFFLINE AI প্রস্তুত');
      }
      return true;
    }
    if (loadPromiseRef.current) return loadPromiseRef.current;

    const pendingLoad = (async () => {
      if (mountedRef.current) {
        setModelBusy(true);
        setStatus('ফোনে AI মডেল লোড হচ্ছে…');
      }
      try {
        const context = await initLlama({
          model: MODEL_PATH,
          n_ctx: 2048,
          n_batch: 256,
          n_gpu_layers: 99,
          use_mlock: true,
        });
        contextRef.current = context;
        if (mountedRef.current) {
          setModelReady(true);
          setStatus('OFFLINE AI প্রস্তুত');
        }
        return true;
      } catch (error) {
        if (mountedRef.current) {
          setStatus('মডেল লোড হয়নি: ' + (error?.message || 'অজানা সমস্যা'));
        }
        return false;
      } finally {
        if (mountedRef.current) setModelBusy(false);
      }
    })();

    loadPromiseRef.current = pendingLoad;
    try {
      return await pendingLoad;
    } finally {
      if (loadPromiseRef.current === pendingLoad) loadPromiseRef.current = null;
    }
  }

  async function downloadAndLoadModel() {
    if (downloadBusyRef.current || contextRef.current) return;
    downloadBusyRef.current = true;
    setModelBusy(true);
    setProgress(0);
    setStatus('মডেল ডাউনলোড হচ্ছে — Wi-Fi ব্যবহার করো');
    try {
      await downloadModelFile({
        fileSystem: FileSystem,
        url: MODEL_URL,
        destinationPath: MODEL_PATH,
        minimumSizeBytes: MIN_MODEL_SIZE_BYTES,
        onProgress: (percentage) => {
          if (mountedRef.current) setProgress(percentage);
        },
      });
      const loaded = await loadLocalModel();
      if (!loaded) {
        setStatus('মডেল লোড হয়নি। আবার চেষ্টা করো।');
      }
    } catch (error) {
      if (mountedRef.current) {
        setStatus('ডাউনলোড/লোড ব্যর্থ: ' + (error?.message || 'আবার চেষ্টা করো'));
      }
    } finally {
      downloadBusyRef.current = false;
      if (mountedRef.current) setModelBusy(false);
    }
  }

  async function sendMessage(textValue) {
    const prompt = (textValue ?? input).trim();
    if (!prompt || thinking) return;
    setInput('');
    const nextMessages = [...messages, { role: 'user', content: prompt }];
    setMessages(nextMessages);
    if (!contextRef.current) {
      setMessages([...nextMessages, {
        role: 'assistant',
        content: 'আগে নিচের বোতাম থেকে অফলাইন AI মডেলটি ডাউনলোড ও লোড করো।',
      }]);
      return;
    }
    setThinking(true);
    setStatus('ULTRON ভাবছে…');
    try {
      const result = await contextRef.current.completion({
        messages: [
          {
            role: 'system',
            content: 'তুমি ULTRON, একটি সহায়ক অফলাইন Android AI সহকারী। ব্যবহারকারীর ভাষায় উত্তর দাও। বাংলা প্রশ্নের উত্তর সহজ, স্বাভাবিক বাংলায় দাও। সংক্ষিপ্ত ও সত্যনিষ্ঠ থাকো। কোনো তথ্য না জানলে তা স্বীকার করো।',
          },
          ...nextMessages.slice(-8),
        ],
        n_predict: 180,
        temperature: 0.7,
        top_p: 0.9,
        stop: ['</s>', '<|im_end|>', '<|endoftext|>'],
      });
      const answer = (result?.text || '').trim() || 'এই প্রশ্নের উত্তর তৈরি করতে পারলাম না।';
      setMessages((old) => [...old, { role: 'assistant', content: answer }]);
      setStatus('OFFLINE AI প্রস্তুত');
      if (speakReplies) {
        Speech.speak(answer, { language: 'bn-BD', rate: 0.95 });
      }
    } catch (error) {
      setMessages((old) => [...old, {
        role: 'assistant',
        content: 'উত্তর তৈরি করতে সমস্যা হয়েছে: ' + (error?.message || 'অজানা সমস্যা'),
      }]);
      setStatus('AI-তে সমস্যা হয়েছে');
    } finally {
      setThinking(false);
    }
  }

  useSpeechRecognitionEvent('start', () => {
    setListening(true);
    setStatus('শুনছি…');
  });
  useSpeechRecognitionEvent('end', () => setListening(false));
  useSpeechRecognitionEvent('result', (event) => {
    const spoken = event.results?.[0]?.transcript?.trim();
    if (spoken && event.isFinal) {
      setListening(false);
      setInput(spoken);
      sendMessage(spoken);
    }
  });
  useSpeechRecognitionEvent('error', (event) => {
    setListening(false);
    setStatus('ভয়েস সমস্যা: ' + (event.message || event.error || 'মাইক পরীক্ষা করো'));
  });

  async function startListening() {
    try {
      const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!permission.granted) {
        setStatus('ভয়েস ব্যবহারে মাইক্রোফোন অনুমতি দরকার');
        return;
      }
      ExpoSpeechRecognitionModule.start({
        lang: 'bn-BD',
        interimResults: false,
        continuous: false,
      });
    } catch (error) {
      setStatus('ভয়েস চালু হয়নি: ' + (error?.message || 'সমস্যা'));
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor="#050912" />
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>ON-DEVICE INTELLIGENCE</Text>
            <Text style={styles.brand}>ULTRON</Text>
          </View>
          <View style={styles.statusPill}>
            <View style={[styles.dot, modelReady && styles.dotReady]} />
            <Text style={styles.statusText}>{modelReady ? 'LOCAL AI' : 'SETUP'}</Text>
          </View>
        </View>

        <View style={styles.statusLine}>
          <Text style={styles.statusLineText}>{status}</Text>
          {modelBusy ? <ActivityIndicator color="#55e5ed" /> : null}
        </View>

        {!modelReady ? (
          <View style={styles.setupCard}>
            <Text style={styles.setupTitle}>তোর ফোনেই AI 🧠</Text>
            <Text style={styles.setupBody}>
              Qwen 0.5B মডেলটি একবার ডাউনলোড হবে। এরপর মূল AI ফোনে অফলাইনে চলবে। API key বা সার্ভার লাগবে না।
            </Text>
            <Text style={styles.modelSize}>মডেল ফাইল: {MODEL_SIZE}</Text>
            {modelBusy && (
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: progress + '%' }]} />
              </View>
            )}
            {modelBusy ? (
              <Text style={styles.progressText}>{progress}%</Text>
            ) : (
              <Pressable style={styles.primaryButton} onPress={downloadAndLoadModel}>
                <Text style={styles.primaryButtonText}>ডাউনলোড ও AI চালু করো</Text>
              </Pressable>
            )}
            <Text style={styles.note}>
              প্রথম ডাউনলোডে ইন্টারনেট লাগবে। পরে মডেল ফাইল ফোনে থাকবে।
            </Text>
          </View>
        ) : (
          <ScrollView
            ref={scrollRef}
            style={styles.chat}
            contentContainerStyle={styles.chatContent}
            onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
          >
            {messages.map((message, index) => (
              <View
                key={index}
                style={[
                  styles.bubble,
                  message.role === 'user' ? styles.userBubble : styles.aiBubble,
                ]}
              >
                <Text style={styles.bubbleLabel}>
                  {message.role === 'user' ? 'তুমি' : 'ULTRON'}
                </Text>
                <Text style={styles.bubbleText}>{message.content}</Text>
              </View>
            ))}
            {thinking && (
              <View style={styles.thinkingRow}>
                <ActivityIndicator color="#55e5ed" />
                <Text style={styles.thinkingText}>ULTRON ভাবছে…</Text>
              </View>
            )}
          </ScrollView>
        )}

        <View style={styles.voiceToggleRow}>
          <Text style={styles.voiceToggleLabel}>উত্তর মুখে বলবে</Text>
          <Pressable onPress={() => setSpeakReplies((value) => !value)}>
            <Text style={styles.voiceToggleValue}>{speakReplies ? 'চালু' : 'বন্ধ'}</Text>
          </Pressable>
        </View>
        <View style={styles.composer}>
          <Pressable
            style={[styles.micButton, listening && styles.micActive]}
            onPress={listening ? () => ExpoSpeechRecognitionModule.stop() : startListening}
            disabled={!modelReady || thinking}
          >
            <Text style={styles.micText}>{listening ? '■' : '🎙'}</Text>
          </Pressable>
          <TextInput
            style={styles.input}
            value={input}
            onChangeText={setInput}
            placeholder="বাংলায় কিছু জিজ্ঞেস করো…"
            placeholderTextColor="#62778b"
            editable={modelReady && !thinking}
            multiline
          />
          <Pressable
            style={styles.sendButton}
            onPress={() => sendMessage()}
            disabled={!modelReady || thinking || !input.trim()}
          >
            <Text style={styles.sendText}>➤</Text>
          </Pressable>
        </View>
        <Text style={styles.footer}>LOCAL MODEL • NO AI API • YOUR DEVICE</Text>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#050912' },
  screen: { flex: 1, paddingHorizontal: 18, paddingTop: 18, paddingBottom: 12 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  eyebrow: { color: '#6c849e', fontSize: 9, letterSpacing: 2.5, fontWeight: '700' },
  brand: { color: '#eaf7ff', fontSize: 28, fontWeight: '900', letterSpacing: 5, marginTop: 4 },
  statusPill: { flexDirection: 'row', alignItems: 'center', gap: 7, borderWidth: 1, borderColor: '#164b51', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 20 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#d69b48' },
  dotReady: { backgroundColor: '#35f0c0' },
  statusText: { color: '#75e8d0', fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  statusLine: { minHeight: 34, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, paddingHorizontal: 4 },
  statusLineText: { color: '#81a0b8', fontSize: 11, flex: 1 },
  setupCard: { flex: 1, justifyContent: 'center', backgroundColor: '#0a1927', borderWidth: 1, borderColor: '#1c5268', borderRadius: 22, padding: 22, marginVertical: 12 },
  setupTitle: { color: '#e5f8ff', fontSize: 23, fontWeight: '800', marginBottom: 12 },
  setupBody: { color: '#a8bdcc', fontSize: 14, lineHeight: 23 },
  modelSize: { color: '#55e5ed', fontSize: 12, fontWeight: '700', marginTop: 18 },
  primaryButton: { backgroundColor: '#0e7890', borderRadius: 14, padding: 16, alignItems: 'center', marginTop: 18 },
  primaryButtonText: { color: '#ffffff', fontWeight: '800', fontSize: 14 },
  progressTrack: { height: 8, borderRadius: 5, backgroundColor: '#1b3546', overflow: 'hidden', marginTop: 20 },
  progressFill: { height: 8, backgroundColor: '#55e5ed' },
  progressText: { color: '#55e5ed', textAlign: 'center', marginTop: 8, fontSize: 12 },
  note: { color: '#71869a', fontSize: 11, lineHeight: 18, marginTop: 16 },
  chat: { flex: 1, marginTop: 8 },
  chatContent: { paddingVertical: 10, gap: 12 },
  bubble: { maxWidth: '88%', borderRadius: 17, padding: 13 },
  userBubble: { alignSelf: 'flex-end', backgroundColor: '#12384b', borderBottomRightRadius: 5 },
  aiBubble: { alignSelf: 'flex-start', backgroundColor: '#101e2c', borderWidth: 1, borderColor: '#1d3b4e', borderBottomLeftRadius: 5 },
  bubbleLabel: { color: '#55dbe6', fontSize: 9, fontWeight: '800', letterSpacing: 1, marginBottom: 5 },
  bubbleText: { color: '#e1edf4', fontSize: 14, lineHeight: 22 },
  thinkingRow: { flexDirection: 'row', alignItems: 'center', gap: 9, padding: 10 },
  thinkingText: { color: '#80a0b5', fontSize: 12 },
  voiceToggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 4, paddingVertical: 8 },
  voiceToggleLabel: { color: '#71869a', fontSize: 11 },
  voiceToggleValue: { color: '#55e5ed', fontSize: 11, fontWeight: '800' },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingTop: 5 },
  micButton: { width: 46, height: 46, borderRadius: 15, backgroundColor: '#10364a', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#28728a' },
  micActive: { backgroundColor: '#74313b', borderColor: '#d76c78' },
  micText: { color: '#e6fbff', fontSize: 19 },
  input: { flex: 1, maxHeight: 100, minHeight: 46, backgroundColor: '#0d1a28', borderWidth: 1, borderColor: '#203d51', borderRadius: 14, color: '#e7f5fb', paddingHorizontal: 13, paddingVertical: 11, fontSize: 14 },
  sendButton: { width: 46, height: 46, borderRadius: 15, backgroundColor: '#0e7890', alignItems: 'center', justifyContent: 'center' },
  sendText: { color: '#ffffff', fontSize: 20, fontWeight: '800' },
  footer: { color: '#40596d', fontSize: 8, textAlign: 'center', letterSpacing: 1.4, marginTop: 12 },
});
