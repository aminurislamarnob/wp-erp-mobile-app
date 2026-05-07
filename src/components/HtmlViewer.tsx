import React, { useMemo, useState } from 'react';
import { StyleSheet, Linking, Platform } from 'react-native';
import { WebView } from 'react-native-webview';
import { useTheme } from '../contexts/ThemeContext';

interface Props {
  html: string;
  fontSize?: number;
}

export default function HtmlViewer({ html, fontSize = 15 }: Props) {
  const { colors, isDark } = useTheme();
  const [height, setHeight] = useState(40);

  const source = useMemo(() => {
    const css = `
      *, *::before, *::after { box-sizing: border-box; }
      html, body {
        margin: 0;
        padding: 0;
        background: transparent;
        color: ${colors.text};
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: ${fontSize}px;
        line-height: 1.55;
        word-wrap: break-word;
        overflow-wrap: anywhere;
      }
      body { padding: 0; }
      p { margin: 0 0 10px 0; }
      p:last-child { margin-bottom: 0; }
      h1, h2, h3, h4, h5, h6 {
        color: ${colors.text};
        margin: 14px 0 8px 0;
        line-height: 1.3;
        font-weight: 700;
      }
      h1 { font-size: ${fontSize + 8}px; }
      h2 { font-size: ${fontSize + 5}px; }
      h3 { font-size: ${fontSize + 3}px; }
      h4 { font-size: ${fontSize + 1}px; }
      a { color: ${colors.primary}; text-decoration: underline; }
      strong, b { font-weight: 700; }
      em, i { font-style: italic; }
      u { text-decoration: underline; }
      s, strike, del { text-decoration: line-through; }
      ul, ol { margin: 0 0 10px 0; padding-left: 22px; }
      li { margin-bottom: 4px; }
      blockquote {
        margin: 0 0 10px 0;
        padding: 4px 12px;
        border-left: 3px solid ${colors.primary};
        color: ${colors.textSecondary};
        background: ${isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)'};
        border-radius: 4px;
      }
      code {
        background: ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'};
        padding: 2px 5px;
        border-radius: 4px;
        font-family: ui-monospace, Menlo, Consolas, monospace;
        font-size: ${fontSize - 1}px;
      }
      pre {
        background: ${isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)'};
        padding: 10px 12px;
        border-radius: 6px;
        overflow-x: auto;
        margin: 0 0 10px 0;
      }
      pre code { background: transparent; padding: 0; }
      hr { border: none; border-top: 1px solid ${colors.border}; margin: 12px 0; }
      img { max-width: 100%; height: auto; border-radius: 6px; }
      table {
        border-collapse: collapse;
        width: 100%;
        margin: 0 0 10px 0;
      }
      th, td {
        border: 1px solid ${colors.border};
        padding: 6px 8px;
        text-align: left;
      }
      th { background: ${isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)'}; }
    `;

    const doc = `<!DOCTYPE html><html><head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
      <style>${css}</style>
    </head><body><div id="root">${html || ''}</div>
    <script>
      function postHeight() {
        var h = document.documentElement.scrollHeight || document.body.scrollHeight;
        window.ReactNativeWebView && window.ReactNativeWebView.postMessage(String(h));
      }
      window.addEventListener('load', postHeight);
      window.addEventListener('resize', postHeight);
      var ro = new ResizeObserver(postHeight);
      ro.observe(document.body);
      setTimeout(postHeight, 50);
      setTimeout(postHeight, 300);
    </script>
    </body></html>`;

    return { html: doc };
  }, [html, colors, isDark, fontSize]);

  return (
    <WebView
      originWhitelist={['*']}
      source={source}
      style={[styles.web, { height, backgroundColor: 'transparent' }]}
      containerStyle={{ backgroundColor: 'transparent' }}
      scrollEnabled={false}
      showsVerticalScrollIndicator={false}
      showsHorizontalScrollIndicator={false}
      automaticallyAdjustContentInsets={false}
      javaScriptEnabled
      domStorageEnabled
      androidLayerType={Platform.OS === 'android' ? 'hardware' : undefined}
      setSupportMultipleWindows={false}
      onMessage={(event) => {
        const next = parseInt(event.nativeEvent.data, 10);
        if (!isNaN(next) && next > 0 && Math.abs(next - height) > 1) {
          setHeight(next);
        }
      }}
      onShouldStartLoadWithRequest={(request) => {
        if (request.url === 'about:blank' || request.url.startsWith('data:')) {
          return true;
        }
        Linking.openURL(request.url).catch(() => {});
        return false;
      }}
    />
  );
}

const styles = StyleSheet.create({
  web: {
    width: '100%',
    backgroundColor: 'transparent',
  },
});
