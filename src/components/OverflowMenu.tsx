import { useRef, useState, type ComponentRef } from 'react';
import { Modal, Platform, Pressable, Text, View, useWindowDimensions } from 'react-native';
import type { MaterialDesignIconsIconName } from '@react-native-vector-icons/material-design-icons';
import { Icon } from '@/components/Icon';

export type OverflowMenuItem = {
  label: string;
  icon?: MaterialDesignIconsIconName;
  destructive?: boolean;
  onPress: () => void;
};

type OverflowMenuProps = {
  items: OverflowMenuItem[];
  accessibilityLabel?: string;
};

type Posicao = { x: number; y: number; width: number; height: number };

const MENU_WIDTH = 208;
const MENU_GAP = 6;
const ITEM_HEIGHT = 48;
const MENU_PADDING = 12;

export function OverflowMenu({
  items,
  accessibilityLabel = 'Mais opções',
}: OverflowMenuProps) {
  const triggerRef = useRef<ComponentRef<typeof Pressable>>(null);
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const [aberto, setAberto] = useState(false);
  const [posicao, setPosicao] = useState<Posicao | null>(null);

  function abrirMenu() {
    triggerRef.current?.measureInWindow((x, y, width, height) => {
      setPosicao({ x, y, width, height });
      setAberto(true);
    });
  }

  function fecharMenu() {
    setAberto(false);
  }

  function selecionar(item: OverflowMenuItem) {
    setAberto(false);

    if (Platform.OS === 'ios') {
      setTimeout(() => item.onPress(), 150);
      return;
    }

    item.onPress();
  }

  const alturaMenu = items.length * ITEM_HEIGHT + MENU_PADDING;
  const cabeAbaixo = posicao
    ? posicao.y + posicao.height + MENU_GAP + alturaMenu <= screenHeight
    : true;

  const top = posicao
    ? cabeAbaixo
      ? posicao.y + posicao.height + MENU_GAP
      : Math.max(8, posicao.y - MENU_GAP - alturaMenu)
    : 0;

  const left = posicao
    ? Math.min(
        Math.max(8, posicao.x + posicao.width - MENU_WIDTH),
        Math.max(8, screenWidth - MENU_WIDTH - 8)
      )
    : 0;

  return (
    <>
      <Pressable
        ref={triggerRef}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ expanded: aberto }}
        onPress={abrirMenu}
        className="h-14 w-14 items-center justify-center rounded-lg active:bg-slate-200 dark:active:bg-slate-700"
      >
        <Icon
          name="dots-vertical"
          size={25}
          color="#64748b"
          darkColor="#cbd5e1"
        />
      </Pressable>

      <Modal
        visible={aberto}
        transparent
        animationType="fade"
        onRequestClose={fecharMenu}
      >
        <View className="flex-1">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Fechar menu"
            onPress={fecharMenu}
            className="absolute inset-0"
          />

          {posicao && (
            <View
              onStartShouldSetResponder={() => true}
              style={{ position: 'absolute', top, left, width: MENU_WIDTH }}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-800"
            >
              {items.map((item) => (
                <Pressable
                  key={item.label}
                  accessibilityRole="button"
                  accessibilityLabel={item.label}
                  onPress={() => selecionar(item)}
                  className="min-h-12 flex-row items-center gap-3 px-4 active:bg-slate-100 dark:active:bg-slate-700"
                >
                  {item.icon && (
                    <Icon
                      name={item.icon}
                      size={20}
                      color={item.destructive ? '#ef4444' : '#64748b'}
                      darkColor={item.destructive ? '#f87171' : '#cbd5e1'}
                    />
                  )}
                  <Text
                    className={
                      item.destructive
                        ? 'text-sm font-semibold text-red-600 dark:text-red-400'
                        : 'text-sm font-semibold text-slate-700 dark:text-slate-200'
                    }
                  >
                    {item.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </Modal>
    </>
  );
}
