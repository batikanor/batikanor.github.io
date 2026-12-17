# Batıkan Bora Ormancı's Portfolio

Welcome to my portfolio website's repository! I'm Batıkan, a software engineer with a track record of winning hackathons and building innovative solutions. Feel free to check my portfolio out at [batikanor.com](https://batikanor.com)

## Features

- Good stuff

## Desktop homepage layout

Keep the entire homepage visible on a Full HD display at default zoom.
Test the available browser viewport in CSS pixels. A 1920 × 1080 monitor
often has fewer than 1,000 pixels left for the page after browser controls.

- Check 1920 × 1080, 1920 × 969, 1920 × 900, 1536 × 864, 1366 × 768 and
  1280 × 720. Check both states of the staging toolbar.
- Keep the introduction, seven photos, project cards, globe, both Explore
  links and the CV, email and LinkedIn row visible without scrolling.
  Keep both Explore labels and the globe stationary on hover and focus.
- Place three prints along the left edge and four along the right, outside
  the centre panel. Keep the smaller TGU print clear of the Osaka song link.
  On narrow screens, put the prints below the panel and let the two new
  photos share a row at equal width. The Zurich link opens the award photo
  directly in the second media panel.
- Name the competition on every print, including the Tourism Technology
  Festival in Salzburg. Put the four-digit year at top left and the coloured
  city button at top right. Avoid repeating either in the result line.
  The city button zooms the homepage globe to the event venue without
  navigating. The photo itself opens the achievement. Keep both controls
  separate from the Osaka song link. Leave faces unmarked at rest. On desktop hover,
  straighten and enlarge the whole print to 1.65×. Keep faces in proportion
  with the original photo. Grow the gold arc and draw it from left to right
  above Batıkan’s face. Never add a separate magnifier to the photo.
  Show the arc immediately for reduced motion. The print should grow inward
  without moving the page. Keep touch and keyboard links usable without zoom.
  Check the Osaka song link both directly and after zooming.
- Keep all tags together in one list with the same treatment for Jury,
  Mentor and every other label. Count each achievement once. A repeated
  tag opens the list of matching achievements, newest first. Show single
  appearances as plain text in both the gallery and standalone articles.
- Adjust spacing to the available height. Preserve readable type and targets.
  Avoid clipping, hiding content, scaling the entire page or disabling
  scrolling to pass this check. Phones, short windows and enlarged text
  must allow natural scrolling.

Before publishing, check the exported homepage with Python 3.10+ and
Playwright for Python. Use installed Chrome or Chromium, or run
`playwright install chromium` in the test environment.

```sh
python3 earth-engine/scripts/introDesktopFit.py staging-dist
```

Pass a production export directory in place of `staging-dist` to check the
same layout without staging tools. The check runs against local files and
blocks external requests.

## Tech Stack

- Next.js 14
- React
- Three.js / React Three Fiber
- TailwindCSS
- WebSocket Integration
- AWS Lambda (for serverless functions)

## Getting Started

1. Install dependencies:

   pnpm install

2. Run the development server:

   pnpm dev

For mobile testing:

    pnpm dev --hostname 0.0.0.0

or

    pnpm dev --hostname 0.0.0.0 --port 3001

and

    ngrok http 3001

Other useful commands:

    # Remove built files
    rm -rf .next

    # Build for production
    pnpm build

    # Run linter
    pnpm lint

## Project Structure

The project follows a standard Next.js 14 structure with App Router:

- `/src/app`: Main application pages and layouts
- `/src/components`: Reusable React components
- `/src/data`: Project and content data
- `/public`: Static assets

## Sui Development

This project includes custom Sui smart contracts located in the `/sui` directory. To publish these contracts to the Devnet, you need to set up the Sui CLI. This is a one-time setup.

### 1. Install Sui CLI

If you don't have it installed, use Homebrew on macOS:

```bash
brew install sui
```

### 2. First-Time Configuration

First, you need some gas. Run `sui client faucet` to get the devnet coins.

The first time you run a command like `publish`, the CLI will prompt you to configure it:

```bash
# From the batikanor.github.io directory
sui client publish --gas-budget 50000000 ./sui/sui-nft
```

Follow the on-screen prompts:

1. **Connect to a Sui Full node server?**: Press `y`
2. **Sui Full node server URL**: It will prompt `Sui Full node server URL (Defaults to Sui Testnet if not specified) :`. Enter the Devnet RPC URL:
   ```
   https://fullnode.devnet.sui.io:443
   ```
3. **Alias for the new environment**: It will prompt `Environment alias for [https://fullnode.devnet.sui.io:443] :`. Enter `devnet`.
4. **Select a key scheme**: It will prompt `Select key scheme to generate keypair (0 for ed25519, 1 for secp256k1, 2: for secp256r1):`. Enter `0` or press Enter to accept the default, ed25519.
5. **Request SUI from faucet?**: Press `y` to get gas tokens for publishing.

After this initial setup, the CLI will remember the configuration, and you can run publish commands directly.

## Contact

- GitHub: [@batikanor](https://github.com/batikanor)
- LinkedIn: [batikanor](https://linkedin.com/in/batikanor)
- Email: batikanor@gmail.com

## License

All rights reserved © 2024 Batıkan Bora Ormancı
