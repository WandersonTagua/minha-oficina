# Minha Oficina Dev para Android

Abra esta pasta (`android`) no Android Studio. Configure o JDK 21 para o Gradle e instale a plataforma Android 36 pelo SDK Manager. Use **Run** para executar no emulador ou em um aparelho de teste.

O app abre `https://minha-oficina-dev.onrender.com/` e usa as contas e os dados desse ambiente. O pacote de debug usa o identificador `br.com.minhaoficina.dev`.

Para gerar o APK de teste pelo terminal no Windows, execute `gradlew.bat :app:assembleDebug`. O arquivo é gerado em `app/build/outputs/apk/debug/app-debug.apk`.

Nos campos de foto, o app oferece **Tirar foto** quando há uma câmera disponível no aparelho e **Escolher da galeria** para selecionar uma imagem existente. A localização é solicitada quando o site pede. As notificações nativas e o AdMob ficam para etapas posteriores.
