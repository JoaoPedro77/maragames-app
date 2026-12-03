import {
  ActivityIndicator,
  Modal,
  Pressable,
  Text,
  View,
} from 'react-native';

type ConfirmDialogProps = {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  erro?: string | null;
  onCancel: () => void;
  onConfirm: () => void;
};

export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  destructive = false,
  loading = false,
  erro = null,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={loading ? undefined : onCancel}
    >
      <View className="flex-1 items-center justify-center bg-black/50 px-6">
        <View className="w-full max-w-md gap-4 rounded-2xl bg-white p-5 dark:bg-slate-800">
          <Text className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
            {title}
          </Text>
          <Text className="text-sm leading-5 text-slate-600 dark:text-slate-300">
            {message}
          </Text>

          {erro ? (
            <Text
              accessibilityRole="alert"
              className="text-sm font-semibold text-red-600 dark:text-red-400"
            >
              {erro}
            </Text>
          ) : null}

          <View className="flex-row gap-3">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={cancelLabel}
              disabled={loading}
              onPress={onCancel}
              className="min-h-11 flex-1 items-center justify-center rounded-xl border border-slate-300 bg-slate-100 active:bg-slate-200 disabled:opacity-40 dark:border-slate-600 dark:bg-slate-700 dark:active:bg-slate-600"
            >
              <Text className="text-sm font-bold text-slate-700 dark:text-slate-200">
                {cancelLabel}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={confirmLabel}
              disabled={loading}
              onPress={onConfirm}
              className={`min-h-11 flex-1 flex-row items-center justify-center gap-2 rounded-xl active:opacity-80 disabled:opacity-40 ${
                destructive
                  ? 'bg-red-600 active:bg-red-700'
                  : 'bg-[#593CBE] active:bg-[#3A2681]'
              }`}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : null}
              <Text className="text-sm font-bold text-white">{confirmLabel}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
