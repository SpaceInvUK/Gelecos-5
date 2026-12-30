package com.geleco5.app;

import android.app.Activity;
import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.RequestConfiguration;
import com.google.android.gms.ads.rewarded.RewardedAd;
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback;
import com.google.android.ump.ConsentInformation;
import com.google.android.ump.ConsentRequestParameters;
import com.google.android.ump.UserMessagingPlatform;
import java.util.function.Consumer;

/**
 * Vídeo com prêmio. Só a pessoa começa um, e nada de anúncio é carregado antes disso: quem não toca não gasta internet nem memória.
 * O jogo é para 13 anos ou mais e não pergunta a idade: por isso os anúncios são não personalizados e de classificação livre ou PG.
 */
final class Videos {
    private static final long PATIENCE = 20_000;
    private static final boolean TEST = BuildConfig.VIDEO.startsWith("ca-app-pub-3940256099942544/");
    private final Handler clock = new Handler(Looper.getMainLooper());
    private final Activity screen;
    /** Recebe "won", "skip" ou "none". */
    private final Consumer<String> done;
    private boolean busy, started, won;

    Videos(Activity screen, Consumer<String> done) { this.screen = screen; this.done = done; }

    void watch() {
        if (busy) return;
        busy = true;
        won = false;
        // Na Europa, a lei pede consentimento antes do primeiro anúncio.
        ConsentInformation info = UserMessagingPlatform.getConsentInformation(screen);
        info.requestConsentInfoUpdate(screen, new ConsentRequestParameters.Builder().build(),
            () -> UserMessagingPlatform.loadAndShowConsentFormIfRequired(screen, problem -> {
                boolean choices = info.getPrivacyOptionsRequirementStatus() == ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED;
                screen.getSharedPreferences("anuncios", Context.MODE_PRIVATE).edit().putBoolean("escolhas", choices).apply();
                load(info);
            }),
            problem -> load(info));
    }

    private void load(ConsentInformation info) {
        if (!info.canRequestAds() && !TEST) { finish("none"); return; }
        clock.postDelayed(() -> finish("none"), PATIENCE);
        if (started) { request(); return; }
        MobileAds.setRequestConfiguration(new RequestConfiguration.Builder()
            .setMaxAdContentRating(RequestConfiguration.MAX_AD_CONTENT_RATING_PG)
            .setPublisherPrivacyPersonalizationState(RequestConfiguration.PublisherPrivacyPersonalizationState.DISABLED)
            .build());
        new Thread(() -> MobileAds.initialize(screen, status -> screen.runOnUiThread(() -> { started = true; if (busy) request(); }))).start();
    }

    private void request() {
        RewardedAd.load(screen, BuildConfig.VIDEO, new AdRequest.Builder().build(), new RewardedAdLoadCallback() {
            @Override public void onAdFailedToLoad(LoadAdError problem) { finish("none"); }
            @Override public void onAdLoaded(RewardedAd ad) {
                if (!busy || screen.isDestroyed()) return; // demorou demais: a pessoa já foi avisada
                clock.removeCallbacksAndMessages(null);
                ad.setFullScreenContentCallback(new FullScreenContentCallback() {
                    @Override public void onAdDismissedFullScreenContent() { finish(won ? "won" : "skip"); }
                    @Override public void onAdFailedToShowFullScreenContent(AdError problem) { finish("none"); }
                });
                ad.show(screen, reward -> won = true); // o valor do prêmio é o do servidor do jogo, não o do AdMob
            }
        });
    }

    private void finish(String how) {
        clock.removeCallbacksAndMessages(null);
        if (!busy) return;
        busy = false;
        if (!screen.isDestroyed()) done.accept(how);
    }

    /** A pessoa pode rever o consentimento dado (exigido na Europa). */
    boolean hasChoices() { return screen.getSharedPreferences("anuncios", Context.MODE_PRIVATE).getBoolean("escolhas", false); }
    void choices() {
        UserMessagingPlatform.getConsentInformation(screen).requestConsentInfoUpdate(screen, new ConsentRequestParameters.Builder().build(),
            () -> UserMessagingPlatform.showPrivacyOptionsForm(screen, problem -> { }), problem -> { });
    }
}
