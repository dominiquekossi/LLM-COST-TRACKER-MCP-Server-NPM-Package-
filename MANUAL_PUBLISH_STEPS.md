# Manual Publishing Steps for LLM Cost Tracker v1.0.0

Follow these steps carefully to publish your package to NPM.

## ✅ Pre-requisites Verified

- [x] NPM Account: `kossidom`
- [x] NPM Email: `houessoudominique@gmail.com` ✅
- [x] Git Email: `houessoudominique@gmail.com` ✅
- [x] Build: Successful ✅
- [x] Tests: 58 passing ✅
- [x] Coverage: 92.73% ✅

## 📝 Step-by-Step Instructions

### Step 1: Verify NPM Login

```bash
npm whoami
```

Expected output: `kossidom`

If not logged in:

```bash
npm login
# Username: kossidom
# Email: houessoudominique@gmail.com
```

### Step 2: Final Build and Test

```bash
npm run build
npm test
```

Both should complete successfully.

### Step 3: Initialize Git Repository

```bash
git init
git add .
git commit -m "Initial commit - v1.0.0"
```

### Step 4: Create GitHub Repository

1. Go to: https://github.com/new
2. Fill in:
   - Repository name: `llm-cost-tracker`
   - Description: `Professional NPM package for tracking LLM API costs, managing budgets, and monitoring usage across multiple providers`
   - Visibility: **Public**
   - Do NOT check "Initialize this repository with a README"
3. Click "Create repository"

### Step 5: Push to GitHub

```bash
git remote add origin https://github.com/kossidom/llm-cost-tracker.git
git branch -M main
git push -u origin main
```

### Step 6: Create Release Tag

```bash
git tag -a v1.0.0 -m "Release version 1.0.0"
git push origin v1.0.0
```

### Step 7: Dry Run (Preview)

```bash
npm publish --dry-run
```

Review the output to ensure only the correct files are included.

### Step 8: Publish to NPM 🚀

```bash
npm publish
```

You should see output like:

```
npm notice
npm notice 📦  llm-cost-tracker@1.0.0
npm notice === Tarball Details ===
npm notice name:          llm-cost-tracker
npm notice version:       1.0.0
...
+ llm-cost-tracker@1.0.0
```

### Step 9: Verify Publication

```bash
npm view llm-cost-tracker
```

Or visit: https://www.npmjs.com/package/llm-cost-tracker

### Step 10: Create GitHub Release

1. Go to: https://github.com/kossidom/llm-cost-tracker/releases/new
2. Fill in:
   - Tag: `v1.0.0` (select existing tag)
   - Release title: `v1.0.0 - Initial Release`
   - Description: Copy content from CHANGELOG.md
3. Click "Publish release"

## 🎉 Success!

Your package is now published! You can install it with:

```bash
npm install llm-cost-tracker
```

## 📊 Post-Publication Checklist

- [ ] Verify package appears on npmjs.com
- [ ] Test installation in a new project
- [ ] Update GitHub repository description
- [ ] Add topics/tags to GitHub repo
- [ ] Share on social media (optional)
- [ ] Monitor for issues/feedback

## 🔧 Troubleshooting

### Error: "You do not have permission to publish"

**Solution**: Make sure you're logged in with the correct account:

```bash
npm logout
npm login
```

### Error: "Package name already exists"

**Solution**: The name is taken. Choose a scoped name:

```bash
# Update package.json name to:
"name": "@kossidom/llm-cost-tracker"
```

### Error: "Git push rejected"

**Solution**: Make sure the GitHub repository exists and you have access:

```bash
git remote -v
# Verify the URL is correct
```

### Error: "npm ERR! 402 Payment Required"

**Solution**: This shouldn't happen for public packages. Verify your NPM account status.

## 📞 Support

If you encounter any issues:

- NPM Support: https://www.npmjs.com/support
- GitHub Issues: https://github.com/kossidom/llm-cost-tracker/issues
- Email: houessoudominique@gmail.com

## 🎯 Quick Reference

```bash
# Complete publish sequence
npm whoami                    # Verify login
npm run build                 # Build package
npm test                      # Run tests
git init                      # Initialize git
git add .                     # Stage files
git commit -m "v1.0.0"       # Commit
git remote add origin <url>   # Add remote
git push -u origin main       # Push to GitHub
git tag -a v1.0.0 -m "v1.0.0" # Create tag
git push origin v1.0.0        # Push tag
npm publish --dry-run         # Preview
npm publish                   # Publish!
```

---

**Good luck with your first NPM package! 🚀**
