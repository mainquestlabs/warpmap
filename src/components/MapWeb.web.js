// Browser version of the map (used only for testing the app in a web browser):
// the same map page in an iframe, with the same message bridge the WebView provides.
import { memo, useEffect, useImperativeHandle, useRef } from 'react';
import mapHtml from '../mapHtml';

const TIMER_RAF = typeof window !== 'undefined' && /[?&]raf=timer/.test(window.location.search);
// test-only: lets the preview keep animating while its browser tab is in the background
if (TIMER_RAF) {
  window.requestAnimationFrame = cb => setTimeout(() => cb(performance.now()), 16);
  window.cancelAnimationFrame = id => clearTimeout(id);
}
const SHIM = '<script>window.ReactNativeWebView={postMessage:function(m){parent.postMessage({__blip:m},"*")}};'
  + (TIMER_RAF ? 'window.requestAnimationFrame=function(cb){return setTimeout(function(){cb(performance.now())},16)};window.cancelAnimationFrame=function(i){clearTimeout(i)};' : '')
  + '</script>';
const HTML = mapHtml.replace('<head>', '<head>' + SHIM);
// A same-origin blob page (not srcdoc): the map sends its page address with tile requests,
// and Chrome rejects "about:srcdoc" there.
const SRC = typeof URL !== 'undefined' && typeof Blob !== 'undefined'
  ? URL.createObjectURL(new Blob([HTML], { type: 'text/html' }))
  : undefined;

export default memo(function MapWeb({ webRef, onMessage }) {
  const frame = useRef(null);
  useImperativeHandle(webRef, () => ({
    injectJavaScript: code => { try { frame.current?.contentWindow?.eval(code); } catch (e) { console.warn(e); } },
  }), []);
  useEffect(() => {
    const onMsg = e => {
      if (e.source === frame.current?.contentWindow && e.data && typeof e.data.__blip === 'string') {
        onMessage({ nativeEvent: { data: e.data.__blip } });
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [onMessage]);
  return (
    <iframe ref={frame} src={SRC} title="Warpmap map"
      style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', border: 0, background: '#111727' }} />
  );
});
