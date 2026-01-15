@echo off
echo Cleaning previous build artifacts...
if exist "android\app\src\main\assets\public" (
    rmdir /s /q "android\app\src\main\assets\public"
)
if exist "android\capacitor-cordova-android-plugins" (
    rmdir /s /q "android\capacitor-cordova-android-plugins"
)

echo Building Web Assets...
call npm run build
if %errorlevel% neq 0 exit /b %errorlevel%
echo Syncing with Capacitor...
call npx cap sync
if %errorlevel% neq 0 exit /b %errorlevel%
echo Building APK...
cd android
call gradlew assembleDebug
cd ..
echo.
echo APK Built successfully!
echo Location: android\app\build\outputs\apk\debug\app-debug.apk
pause