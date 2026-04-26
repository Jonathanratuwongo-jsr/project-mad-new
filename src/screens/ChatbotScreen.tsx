import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { runConvexAction } from '@/lib/convexClient';
import { colors, radius, spacing } from '@/theme';

type Props = {
  navigation: any;
};

export function ChatbotScreen({ navigation }: Props) {
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'bot'; text: string }>>([
    { role: 'bot', text: 'Halo! Tanyakan apa pun tentang claim makanan, eligibility, dan provider terdekat.' },
  ]);
  const [loading, setLoading] = useState(false);

  const onAsk = async () => {
    if (!message.trim()) return;
    setLoading(true);
    try {
      const nextUserText = message.trim();
      setMessages((prev) => [...prev, { role: 'user', text: nextUserText }]);
      setMessage('');

      const recent = [...messages, { role: 'user', text: nextUserText }]
        .slice(-8)
        .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.text}`)
        .join('\n');

      const result = await runConvexAction('ai:chatbot', { message: recent });
      const parsed = result as { reply?: string };
      setMessages((prev) => [...prev, { role: 'bot', text: parsed.reply ?? 'Tidak ada jawaban saat ini.' }]);
    } catch (error) {
      setMessages((prev) => [...prev, { role: 'bot', text: error instanceof Error ? error.message : 'Chatbot gagal diproses.' }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <View style={styles.container}>
        <Text style={styles.title}>ZeroBite AI Chatbot</Text>
        <ScrollView style={styles.reply}>
          {messages.map((msg, idx) => (
            <View key={`${msg.role}-${idx}`} style={msg.role === 'user' ? styles.userBubble : styles.botBubble}>
              <Text style={msg.role === 'user' ? styles.userText : styles.botText}>{msg.text}</Text>
            </View>
          ))}
        </ScrollView>

        <TextInput
          value={message}
          onChangeText={setMessage}
          placeholder="Contoh: Bagaimana cara claim food?"
          placeholderTextColor={colors.muted}
          style={styles.input}
        />

        <TouchableOpacity style={styles.askButton} onPress={onAsk} disabled={loading}>
          {loading ? <ActivityIndicator color="#FFF" /> : <Text style={styles.askButtonText}>Kirim</Text>}
        </TouchableOpacity>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Text style={styles.backButtonText}>Kembali</Text>
        </TouchableOpacity>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  title: { color: colors.text, fontSize: 26, fontWeight: '900', marginBottom: spacing.md },
  reply: {
    color: colors.text,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    minHeight: 140,
    maxHeight: 330,
    lineHeight: 22,
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: colors.primary,
    borderRadius: 12,
    padding: 10,
    marginBottom: spacing.sm,
    maxWidth: '85%',
  },
  botBubble: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 10,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    maxWidth: '88%',
  },
  userText: { color: '#FFF', lineHeight: 21 },
  botText: { color: colors.text, lineHeight: 21 },
  input: {
    marginTop: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    backgroundColor: '#FFF',
    color: colors.text,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  askButton: {
    marginTop: spacing.md,
    backgroundColor: colors.primary,
    borderRadius: radius.sm,
    paddingVertical: 12,
    alignItems: 'center',
  },
  askButtonText: { color: '#FFF', fontWeight: '800' },
  backButton: {
    marginTop: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: '#FFF',
  },
  backButtonText: { color: colors.text, fontWeight: '700' },
});
