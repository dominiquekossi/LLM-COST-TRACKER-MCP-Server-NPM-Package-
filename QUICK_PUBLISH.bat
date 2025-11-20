@echo off
REM LLM Cost Tracker v1.0.0 - Quick Publish Script (Windows)
REM This script automates the publishing process

echo.
echo ========================================
echo LLM Cost Tracker v1.0.0 - Publishing
echo ========================================
echo.

REM Step 1: Verify NPM login
echo Step 1: Verifying NPM account...
call npm whoami
if errorlevel 1 (
    echo ERROR: Not logged in to NPM. Please run: npm login
    pause
    exit /b 1
)
echo SUCCESS: NPM account verified
echo.

REM Step 2: Run tests
echo Step 2: Running tests...
call npm test
if errorlevel 1 (
    echo ERROR: Tests failed. Please fix before publishing.
    pause
    exit /b 1
)
echo SUCCESS: All tests passed
echo.

REM Step 3: Build
echo Step 3: Building package...
call npm run build
if errorlevel 1 (
    echo ERROR: Build failed. Please fix before publishing.
    pause
    exit /b 1
)
echo SUCCESS: Build successful
echo.

REM Step 4: Initialize Git
echo Step 4: Initializing Git repository...
if not exist .git (
    git init
    git add .
    git commit -m "Initial commit - v1.0.0"
    echo SUCCESS: Git repository initialized
) else (
    echo SUCCESS: Git repository already exists
)
echo.

REM Step 5: GitHub setup
echo Step 5: Setting up GitHub remote...
set /p created_repo="Have you created the GitHub repository? (y/n): "
if /i "%created_repo%"=="y" (
    git remote add origin https://github.com/kossidom/llm-cost-tracker.git 2>nul
    git branch -M main
    git push -u origin main
    echo SUCCESS: Pushed to GitHub
) else (
    echo WARNING: Please create the repository at: https://github.com/new
    echo          Repository name: llm-cost-tracker
    echo          Then run: git remote add origin https://github.com/kossidom/llm-cost-tracker.git
    echo                   git branch -M main
    echo                   git push -u origin main
)
echo.

REM Step 6: Create Git tag
echo Step 6: Creating release tag...
git tag -a v1.0.0 -m "Release version 1.0.0" 2>nul
git push origin v1.0.0 2>nul
echo SUCCESS: Release tag created
echo.

REM Step 7: Dry run
echo Step 7: Running publish dry-run...
call npm publish --dry-run
echo.

REM Step 8: Confirm publish
echo Step 8: Ready to publish!
set /p confirm_publish="Do you want to publish to NPM now? (y/n): "
if /i "%confirm_publish%"=="y" (
    call npm publish
    if errorlevel 1 (
        echo ERROR: Publish failed. Please check the error above.
        pause
        exit /b 1
    )
    echo.
    echo ========================================
    echo SUCCESS! Package published to NPM!
    echo ========================================
    echo.
    echo View your package: https://www.npmjs.com/package/llm-cost-tracker
    echo Install with: npm install llm-cost-tracker
    echo.
    echo Next steps:
    echo 1. Create GitHub release: https://github.com/kossidom/llm-cost-tracker/releases/new
    echo 2. Share with the community!
) else (
    echo WARNING: Publish cancelled. Run 'npm publish' when ready.
)

echo.
echo ========================================
echo Publishing process complete!
echo ========================================
pause
