#!/bin/bash

# LLM Cost Tracker v1.0.0 - Quick Publish Script
# This script automates the publishing process

echo "🚀 LLM Cost Tracker v1.0.0 - Publishing Script"
echo "================================================"
echo ""

# Step 1: Verify NPM login
echo "📋 Step 1: Verifying NPM account..."
npm whoami
if [ $? -ne 0 ]; then
    echo "❌ Not logged in to NPM. Please run: npm login"
    exit 1
fi
echo "✅ NPM account verified"
echo ""

# Step 2: Run tests
echo "🧪 Step 2: Running tests..."
npm test
if [ $? -ne 0 ]; then
    echo "❌ Tests failed. Please fix before publishing."
    exit 1
fi
echo "✅ All tests passed"
echo ""

# Step 3: Build
echo "🔨 Step 3: Building package..."
npm run build
if [ $? -ne 0 ]; then
    echo "❌ Build failed. Please fix before publishing."
    exit 1
fi
echo "✅ Build successful"
echo ""

# Step 4: Initialize Git (if not already)
echo "📦 Step 4: Initializing Git repository..."
if [ ! -d .git ]; then
    git init
    git add .
    git commit -m "Initial commit - v1.0.0"
    echo "✅ Git repository initialized"
else
    echo "✅ Git repository already exists"
fi
echo ""

# Step 5: Ask for GitHub remote
echo "🔗 Step 5: Setting up GitHub remote..."
read -p "Have you created the GitHub repository? (y/n): " created_repo
if [ "$created_repo" = "y" ]; then
    git remote add origin https://github.com/kossidom/llm-cost-tracker.git 2>/dev/null || echo "Remote already exists"
    git branch -M main
    git push -u origin main
    echo "✅ Pushed to GitHub"
else
    echo "⚠️  Please create the repository at: https://github.com/new"
    echo "   Repository name: llm-cost-tracker"
    echo "   Then run: git remote add origin https://github.com/kossidom/llm-cost-tracker.git"
    echo "            git branch -M main"
    echo "            git push -u origin main"
fi
echo ""

# Step 6: Create Git tag
echo "🏷️  Step 6: Creating release tag..."
git tag -a v1.0.0 -m "Release version 1.0.0" 2>/dev/null || echo "Tag already exists"
git push origin v1.0.0 2>/dev/null || echo "Tag already pushed"
echo "✅ Release tag created"
echo ""

# Step 7: Dry run
echo "🔍 Step 7: Running publish dry-run..."
npm publish --dry-run
echo ""

# Step 8: Confirm publish
echo "📤 Step 8: Ready to publish!"
read -p "Do you want to publish to NPM now? (y/n): " confirm_publish
if [ "$confirm_publish" = "y" ]; then
    npm publish
    if [ $? -eq 0 ]; then
        echo ""
        echo "🎉 SUCCESS! Package published to NPM!"
        echo ""
        echo "📦 View your package: https://www.npmjs.com/package/llm-cost-tracker"
        echo "📥 Install with: npm install llm-cost-tracker"
        echo ""
        echo "Next steps:"
        echo "1. Create GitHub release: https://github.com/kossidom/llm-cost-tracker/releases/new"
        echo "2. Share with the community!"
    else
        echo "❌ Publish failed. Please check the error above."
        exit 1
    fi
else
    echo "⚠️  Publish cancelled. Run 'npm publish' when ready."
fi

echo ""
echo "================================================"
echo "✨ Publishing process complete!"
