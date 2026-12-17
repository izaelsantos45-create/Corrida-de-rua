import fs from 'node:fs';
import path from 'node:path';

// 1) Atualiza styles.xml para tela cheia real (incluindo área de câmera/notch)
const stylesPath = path.resolve('android/app/src/main/res/values/styles.xml');
if (fs.existsSync(stylesPath)) {
  let styles = fs.readFileSync(stylesPath, 'utf-8');
  if (!styles.includes('windowLayoutInDisplayCutoutMode')) {
    const fullscreenItems = `
        <item name="android:windowFullscreen">true</item>
        <item name="android:windowLayoutInDisplayCutoutMode">shortEdges</item>
        <item name="android:statusBarColor">@android:color/transparent</item>
        <item name="android:navigationBarColor">@android:color/transparent</item>
        <item name="android:windowBackground">#05050a</item>
        <item name="android:enforceStatusBarContrast">false</item>
        <item name="android:enforceNavigationBarContrast">false</item>
    </style>`;
    styles = styles.replace(/<\/style>/g, (match, offset, str) => {
      // Aplica no estilo AppTheme.NoActionBar (ou no último </style>)
      return match;
    });
    // Insere dentro de AppTheme.NoActionBar se existir, senão em AppTheme
    if (styles.includes('name="AppTheme.NoActionBar"')) {
      styles = styles.replace(
        /(<style name="AppTheme\.NoActionBar"[\s\S]*?)(<\/style>)/,
        `$1${fullscreenItems}`
      );
    } else {
      styles = styles.replace(
        /(<style name="AppTheme"[\s\S]*?)(<\/style>)/,
        `$1${fullscreenItems}`
      );
    }
    fs.writeFileSync(stylesPath, styles, 'utf-8');
    console.log('styles.xml atualizado para tela cheia imersiva.');
  }
} else {
  console.warn('styles.xml não encontrado:', stylesPath);
}

// 2) Atualiza MainActivity.java para esconder barras do Android (Immersive Sticky)
const mainActivityPath = path.resolve('android/app/src/main/java/com/streettuning3d/race/MainActivity.java');
if (fs.existsSync(mainActivityPath)) {
  const javaCode = `package com.streettuning3d.race;

import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        enableImmersiveFullscreen();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            enableImmersiveFullscreen();
        }
    }

    private void enableImmersiveFullscreen() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }

        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (controller != null) {
            controller.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            controller.hide(WindowInsetsCompat.Type.systemBars());
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_FULLSCREEN
            );
        }
    }
}
`;
  fs.writeFileSync(mainActivityPath, javaCode, 'utf-8');
  console.log('MainActivity.java atualizado para tela cheia imersiva.');
} else {
  console.warn('MainActivity.java não encontrado:', mainActivityPath);
}
