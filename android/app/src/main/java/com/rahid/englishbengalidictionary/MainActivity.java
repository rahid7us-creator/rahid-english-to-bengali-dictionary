package com.rahid.englishbengalidictionary;

import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import java.util.Locale;

public class MainActivity extends BridgeActivity {

    private TextToSpeech tts;
    private boolean ttsReady = false;
    private String pendingSpeech = null;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        initTts();
        WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView != null) {
            webView.addJavascriptInterface(new TtsBridge(), "RahidTTS");
        }
    }

    private void initTts() {
        tts = new TextToSpeech(getApplicationContext(), status -> {
            if (status == TextToSpeech.SUCCESS && tts != null) {
                tts.setLanguage(Locale.US);
                ttsReady = true;
                if (pendingSpeech != null) {
                    String text = pendingSpeech;
                    pendingSpeech = null;
                    tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "rahid-tts");
                }
            }
        });
    }

    private class TtsBridge {
        @JavascriptInterface
        public void speak(final String text) {
            if (text == null) return;
            final String clean = text.trim();
            if (clean.isEmpty()) return;
            runOnUiThread(() -> {
                if (tts != null && ttsReady) {
                    tts.speak(clean, TextToSpeech.QUEUE_FLUSH, null, "rahid-tts");
                } else {
                    pendingSpeech = clean;
                }
            });
        }
    }

    @Override
    public void onDestroy() {
        if (tts != null) {
            tts.stop();
            tts.shutdown();
            tts = null;
        }
        super.onDestroy();
    }
}
