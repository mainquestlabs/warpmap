// The map runs inside a WebView. Memoized so UI updates never re-render it.
import { memo } from 'react';
import { StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';
import mapHtml from '../mapHtml';

const SOURCE = { html: mapHtml };

export default memo(function MapWeb({ webRef, onMessage }) {
  return (
    <WebView
      ref={webRef}
      source={SOURCE}
      originWhitelist={['*']}
      onMessage={onMessage}
      javaScriptEnabled
      scrollEnabled={false}
      bounces={false}
      overScrollMode="never"
      allowsLinkPreview={false}
      textInteractionEnabled={false}
      setSupportMultipleWindows={false}
      style={styles.web}
      containerStyle={styles.web}
    />
  );
});

const styles = StyleSheet.create({ web: { flex: 1, backgroundColor: '#111727' } });
