import React from 'react';
import { SafeAreaView, View, Text, StyleSheet, StatusBar, Pressable } from 'react-native';

export default function App() {
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor="#050912" />
      <View style={styles.container}>
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>PERSONAL AI SYSTEM</Text>
            <Text style={styles.brand}>ULTRON</Text>
          </View>
          <View style={styles.status}>
            <View style={styles.dot} />
            <Text style={styles.statusText}>READY</Text>
          </View>
        </View>

        <View style={styles.center}>
          <View style={styles.orbitOuter}>
            <View style={styles.orbitInner}>
              <View style={styles.core}>
                <Text style={styles.coreText}>U</Text>
              </View>
            </View>
          </View>
          <Text style={styles.greeting}>SYSTEM READY</Text>
          <Text style={styles.subtitle}>Your assistant is standing by.</Text>
        </View>

        <Pressable style={styles.micButton} onPress={() => {}}>
          <Text style={styles.micIcon}>◉</Text>
          <Text style={styles.micLabel}>VOICE CONTROL — COMING SOON</Text>
        </Pressable>
        <Text style={styles.hint}>INTELLIGENCE  •  AUTOMATION  •  ASSISTANCE</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#050912' },
  container: { flex: 1, paddingHorizontal: 24, paddingTop: 22, paddingBottom: 28, justifyContent: 'space-between' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  eyebrow: { color: '#6c849e', fontSize: 10, letterSpacing: 3, fontWeight: '700' },
  brand: { color: '#eaf7ff', fontSize: 30, fontWeight: '900', letterSpacing: 5, marginTop: 5 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 7, borderWidth: 1, borderColor: '#164b51', paddingHorizontal: 11, paddingVertical: 7, borderRadius: 20 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#35f0c0' },
  statusText: { color: '#75e8d0', fontSize: 10, fontWeight: '800', letterSpacing: 1.5 },
  center: { alignItems: 'center', justifyContent: 'center' },
  orbitOuter: { width: 238, height: 238, borderRadius: 119, borderWidth: 1, borderColor: '#174d68', alignItems: 'center', justifyContent: 'center', backgroundColor: '#081522' },
  orbitInner: { width: 190, height: 190, borderRadius: 95, borderWidth: 1, borderColor: '#267b91', alignItems: 'center', justifyContent: 'center' },
  core: { width: 126, height: 126, borderRadius: 63, backgroundColor: '#0d2d43', borderWidth: 2, borderColor: '#4ad9e8', alignItems: 'center', justifyContent: 'center', shadowColor: '#31d7ed', shadowOpacity: 0.55, shadowRadius: 25, elevation: 12 },
  coreText: { color: '#d9fbff', fontSize: 64, fontWeight: '300' },
  greeting: { color: '#e5f8ff', fontSize: 17, fontWeight: '800', letterSpacing: 4, marginTop: 34 },
  subtitle: { color: '#71869a', fontSize: 13, marginTop: 9 },
  micButton: { minHeight: 58, borderRadius: 18, backgroundColor: '#0d293b', borderWidth: 1, borderColor: '#23718a', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 12 },
  micIcon: { color: '#55e5ed', fontSize: 20 },
  micLabel: { color: '#d8faff', fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  hint: { color: '#4f667a', fontSize: 9, textAlign: 'center', letterSpacing: 1.5 }
});