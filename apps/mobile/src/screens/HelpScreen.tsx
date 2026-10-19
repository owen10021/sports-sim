import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { DecisionRow } from '../design/components/DecisionRow';
import { Screen } from '../design/components/Screen';
import { Txt } from '../design/components/Txt';
import { tokens } from '../design/tokens';
import {
  HELP_QUESTIONS,
  HELP_TOPICS,
  findHelpTopic,
  type HelpTopic,
} from '../onboarding/helpCatalog';

function Answer({ question, body }: { question: string; body: string }) {
  return (
    <View style={{ gap: tokens.space.xxs, marginBottom: tokens.space.md }}>
      <Txt variant="bodyStrong">{question}</Txt>
      <Txt variant="body" tone="dim">
        {body}
      </Txt>
    </View>
  );
}

function TopicBody({ topic }: { topic: HelpTopic }) {
  return (
    <View
      style={{
        paddingHorizontal: tokens.space.md,
        paddingTop: tokens.space.sm,
        borderBottomWidth: tokens.hairlineWidth,
        borderBottomColor: tokens.color.hairline,
      }}
    >
      <Answer question={HELP_QUESTIONS.meaning} body={topic.meaning} />
      <Answer question={HELP_QUESTIONS.matters} body={topic.matters} />
      <Answer question={HELP_QUESTIONS.determined} body={topic.determined} />
    </View>
  );
}

/**
 * GM Academy: a permanent, always-available reference. It is static text, so it works at any
 * time and reads nothing from the career. Opens to one topic when linked with `?topic=id`.
 */
export function HelpScreen() {
  const params = useLocalSearchParams<{ topic?: string }>();
  const requested =
    typeof params.topic === 'string' ? findHelpTopic(params.topic) : null;
  const [openId, setOpenId] = useState<string | null>(requested?.id ?? null);

  return (
    <Screen
      title="GM Academy"
      subtitle="What things mean, why they matter and how they are determined."
    >
      <View style={{ marginTop: tokens.space.md }}>
        {HELP_TOPICS.map((topic) => {
          const open = topic.id === openId;
          return (
            <View key={topic.id}>
              <DecisionRow
                title={topic.title}
                detail={topic.summary}
                actionLabel={open ? 'Hide explanation' : 'Show explanation'}
                onPress={() => setOpenId(open ? null : topic.id)}
              />
              {open && <TopicBody topic={topic} />}
            </View>
          );
        })}
      </View>
    </Screen>
  );
}
