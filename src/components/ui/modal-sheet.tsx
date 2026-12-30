import { Modal, ScrollView, Text, View } from "react-native";

import { Card } from "@/components/ui/card";

type ModalSheetProps = {
  visible: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  actions?: React.ReactNode;
};

export function ModalSheet({
  visible,
  title,
  subtitle,
  onClose,
  children,
  actions,
}: ModalSheetProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View className="flex-1 items-center justify-center bg-black/50 p-4 w-80">
        <ScrollView
          className="w-full max-w-[520px]"
          contentContainerStyle={{ flexGrow: 1, justifyContent: "center" }}
          keyboardShouldPersistTaps="handled"
        >
          <Card className="gap-4 p-5">
            <View className="gap-1">
              <Text className="text-lg font-semibold text-foreground">
                {title}
              </Text>
              {subtitle ? (
                <Text className="text-[13px] leading-5 text-foreground-secondary">
                  {subtitle}
                </Text>
              ) : null}
            </View>
            {children}
            {actions ? (
              <View className="flex-row flex-wrap justify-end gap-2 border-t border-border pt-3">
                {actions}
              </View>
            ) : null}
          </Card>
        </ScrollView>
      </View>
    </Modal>
  );
}
