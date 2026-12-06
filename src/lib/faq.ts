export const FAQ: { q: string; a: string }[] = [
  {
    q: "Is this an official Instagram product?",
    a: "No. Scrollback is an independent, unofficial project. It isn't affiliated with, endorsed by or sponsored by Instagram, Meta or Spotify. It only reads the data export that Instagram gives you.",
  },
  {
    q: "How do I download my Instagram data?",
    a: "In Instagram, open your profile → menu (☰) → Accounts Center → Your information and permissions → Export your information → Create export. Pick your Instagram profile, choose Export to device, select the information you want, set a date range (e.g. January 1 to today), choose JSON as the format, then start the export. Our import page has a step-by-step visual guide.",
  },
  {
    q: "How long does the export take?",
    a: "Meta prepares the file for you. Small accounts can be ready within minutes; large accounts can take much longer (sometimes days). You'll get a notification when it's ready, and the download link is only available for a limited time, so grab it when it arrives.",
  },
  {
    q: "Is my data safe?",
    a: "Your archive is unzipped and analysed by JavaScript running inside your own browser tab. It is never uploaded to Scrollback servers. By default it lives only in memory and disappears when you close the tab — unless you choose “Remember on this device”, which stores it in your browser only.",
  },
  {
    q: "Can Scrollback see my messages?",
    a: "Your browser reads your message files locally to count messages, words and emoji. That text never leaves your device, isn't sent to any AI service, and isn't shown on shareable cards. Names can be hidden before you share anything.",
  },
  {
    q: "Can I see exactly how many reels I swiped?",
    a: "Not exactly. Instagram exports only include a short, recent window of viewing history and don't always say which videos were reels. We show the views that were actually recorded, and — clearly labelled — a projection of what that pace would mean over a year.",
  },
  {
    q: "Can I see my exact screen time?",
    a: "Instagram's export doesn't include screen time. You can type in your average daily Instagram time from your phone's Screen Time (iOS) or Digital Wellbeing (Android) settings, and we'll turn it into a clearly labelled estimate.",
  },
  {
    q: "Does this work with private accounts?",
    a: "Yes. You're exporting your own data, so it works the same whether your account is public or private.",
  },
  {
    q: "Can I import from Google Drive?",
    a: "Yes, when the site has Google Drive configured. You connect Google, pick your Instagram ZIP in the Google Picker, and only that one file is downloaded — straight into your browser. Meta's direct transfer to Google Drive is aimed at photos and videos, so the reliable route is to download your JSON export and save the ZIP to Drive yourself.",
  },
  {
    q: "Is the product free?",
    a: "Yes. There's no account, no paywall and no ads.",
  },
  {
    q: "Can I generate Wrapped for previous years?",
    a: "Yes, if your export covers them. Choose a wider date range (or all time) when you request the export, then switch the year on the stats page or the processing screen.",
  },
];
