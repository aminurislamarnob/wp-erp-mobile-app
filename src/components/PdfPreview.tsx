import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  StyleSheet,
  TouchableOpacity,
  Text,
  ActivityIndicator,
  Platform,
  StatusBar,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { Feather } from '@expo/vector-icons';
import * as Sharing from 'expo-sharing';
import { useTheme } from '../contexts/ThemeContext';
import { spacing, fontSize } from '../constants/theme';

interface PdfPreviewProps {
  uri: string | null;
  filename?: string;
  onClose: () => void;
}

/**
 * In-app PDF preview.
 *
 * - iOS: WebView renders PDFs natively (both remote URLs and local file:// URIs).
 * - Android remote URLs: wrapped in Google Docs viewer (Android WebView can't render PDFs directly).
 * - Android local file:// URIs: WebView can't render PDFs there either, so we hand off to the
 *   system viewer via expo-sharing. The modal closes automatically once the share sheet opens.
 */
export default function PdfPreview({ uri, filename, onClose }: PdfPreviewProps) {
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const visible = !!uri;
  const isLocal = !!uri && uri.startsWith('file://');
  const needsExternalViewer = visible && Platform.OS === 'android' && isLocal;

  // Android + local PDF → no in-app preview; trigger the system share/open sheet.
  useEffect(() => {
    if (!needsExternalViewer || !uri) return;
    (async () => {
      try {
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
        }
      } catch {
        // user cancelled or sharing failed; nothing to do
      } finally {
        onClose();
      }
    })();
  }, [needsExternalViewer, uri, onClose]);

  // Reset spinner when uri changes
  useEffect(() => {
    setLoading(true);
  }, [uri]);

  if (needsExternalViewer) return null;

  const webUri = uri
    ? Platform.OS === 'android' && !isLocal
      ? `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(uri)}`
      : uri
    : '';

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <StatusBar backgroundColor="#111827" barStyle="light-content" />
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Feather name="x" size={22} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.title} numberOfLines={1}>
            {filename || 'PDF Preview'}
          </Text>
          <View style={{ width: 22 }} />
        </View>

        {visible && uri ? (
          <View style={{ flex: 1, backgroundColor: '#1F2937' }}>
            <WebView
              source={{ uri: webUri }}
              originWhitelist={['*']}
              allowFileAccess
              allowFileAccessFromFileURLs
              allowUniversalAccessFromFileURLs
              onLoadEnd={() => setLoading(false)}
              startInLoadingState
              renderLoading={() => (
                <View style={styles.loader} pointerEvents="none">
                  <ActivityIndicator size="large" color={colors.primary} />
                </View>
              )}
              style={{ backgroundColor: '#1F2937' }}
            />
            {loading ? (
              <View style={styles.loader} pointerEvents="none">
                <ActivityIndicator size="large" color="#fff" />
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#111827' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: (StatusBar.currentHeight || 0) + spacing.sm,
    paddingBottom: spacing.sm + 2,
    backgroundColor: '#111827',
    gap: spacing.md,
  },
  title: {
    flex: 1,
    color: '#fff',
    fontSize: fontSize.md,
    fontWeight: '600',
    textAlign: 'center',
  },
  loader: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
