If your QR code stopped working after it was printed, scan it and look at what happens. If your camera shows nothing, the print is the problem. If it opens an error page, the website it points to has moved or gone down. If it opens a page about an expired trial, a paused code or a plan upgrade, the company that made the code has switched off its redirect. Each of those has a different fix, and only one of them means you have to reprint.

## Key facts

- A QR code's printed pattern never expires. When a code stops working, either the print can't be read, the page it opens is gone, or the company running its redirect switched it off.
- Scan it and read the address your phone shows. Your own website means a static code; a short link on another company's domain means a dynamic code.
- Only a switched-off dynamic code from another company forces a reprint, unless you pay that company to turn it back on. A broken page can be fixed on your website without touching the code.
- Many QR companies deactivate dynamic codes when a free trial ends or a paid plan lapses. QRCG by Bitly and Uniqode say so in their own help centres.
- Static codes can't be switched off by anyone, because there's no company in the middle.

## Find your symptom

| What you see when you scan | What failed | What to do |
| --- | --- | --- |
| The camera doesn't react at all | The print: size, contrast, glare, damage or missing margin | Try a second phone, better light and a closer distance. If no phone reads it, reprint it larger and dark on light |
| Some phones read it and others don't | The print is borderline | Reprint bigger, with a clear white border and no gloss |
| A "page not found" or browser error | The destination website | Fix or restore that page, or point the code somewhere else if it's editable |
| A login screen or "access denied" | The destination is private | Make the page or file public, then test in a private browser window |
| "This QR code has been deactivated", "trial ended" or a pricing page | The QR company's redirect | Sign in to that account, or replace the code (see below) |
| A "destination preview" page with an ad, then your page | A free Bitly link | Upgrade that Bitly account or reprint, see [Bitly QR code showing an ad?](/blog/bitly-qr-code-ad-preview-page) |
| The wrong page, but it loads fine | An old or mistyped link | Edit it if the code is dynamic, otherwise make a new code |

## Step 1: rule out the print

Scan the same code with two phones, in good light, from about 20 to 30 cm away. Keep the whole square and the blank margin around it in the frame. If neither phone gets a link out of it, the QR pattern itself is unreadable. Common causes are a code printed too small for the distance people scan from, light ink on a dark background, a laminated or glossy surface catching light, or a crease through the middle.

No QR company can fix this one, because the problem is on the paper. Print a new copy at a bigger size, test one sample on a couple of phones, then print the rest.

## Step 2: read the link inside the code

If a phone does read it, look at the web address it shows before you tap. That address tells you what kind of code you have.

- **It's your own website or file** (like yourcafe.com/menu or a Google Drive link). This is a static code. The link is stored in the pattern itself, so no QR company is involved. If it fails, the problem is that page.
- **It's a short link on someone else's domain** (a QR company's or link shortener's domain). This is a dynamic code. Every scan goes to that company first, and their server forwards it to your page. If their server stops forwarding, the code stops working even though your website is fine.

If the address is a domain you don't recognise at all, on a code someone may have stuck over yours, see [is it safe to scan a QR code?](/blog/is-it-safe-to-scan-a-qr-code) for how to spot a swapped code.

Write down the exact address. You'll need it for everything below.

## Step 3: if the destination is broken

Open the address from the code directly in a browser on mobile data. If it fails there too, the website is the problem, not the QR code.

Websites get rebuilt, pages get renamed, menus get moved to a new PDF link, and every printed code pointing at the old address lands on an error. If you control that website, the simplest fix is to put the page back at the old address, or set up a redirect from the old address to the new one. That repairs every printed copy without touching the code.

If the code is dynamic and you can still sign in to the account that made it, change the destination there and every printed copy works again.

If the browser can't find the site at all, or shows a parking page from a domain registrar, the domain itself may have expired. Renew it at your registrar and the printed codes work again. If someone else has already registered it, stop using the code. Our guide on [what happens when a QR code's domain expires](/blog/qr-code-domain-expired) covers both cases.

If it's a shared file (Google Drive, Dropbox, OneDrive), check that sharing is set to "anyone with the link" and test it in a private window where you aren't signed in.

## Step 4: if the QR company switched it off

A page saying the code was deactivated, the trial ended, or you need to upgrade means the redirect has been turned off. Your phone and your print are fine. This usually happens when a free trial ends, a subscription lapses or is cancelled, or the account goes over a plan limit.

This is common and documented by the companies themselves. QRCG by Bitly (qr-code-generator.com) [says in its help center](https://support.qr-code-generator.com/hc/en-us/articles/7665013224205-I-received-a-message-saying-that-my-QR-Codes-will-be-deactivated-What-does-that-mean) that dynamic codes made during its 14-day trial are deactivated when the trial ends. Uniqode's help center [says](https://docs.uniqode.com/en/articles/17190918-what-happens-to-my-qr-codes-when-my-subscription-changes-or-ends) its dynamic codes stop working when a trial expires, and after the renewal date if you cancel. Other companies have their own rules, so check the policy of whoever made your code. We put [11 QR companies' cancellation policies side by side](/blog/what-happens-to-qr-codes-when-you-cancel). If the code came from a $1 download that turned into a subscription, here is [how to cancel and what to expect](/blog/qr-code-1-dollar-trial-subscription).

You have two real options:

1. **Turn it back on with the same company.** Sign in to the original account and follow their reactivation steps, which usually means paying for a plan. QRCG's [reactivation guide](https://support.qr-code-generator.com/hc/en-us/articles/7665090677005-How-can-I-reactivate-my-QR-Codes) says you have to upgrade the original account; a new account or a new code with the same content won't bring the old one back.
2. **Replace the code.** Make a new one somewhere else and reprint. Put a sticker over the old code in the meantime if reprinting takes a while.

What you can't do is fix it from a different QR service. The old short link belongs to the company that made it, and no other company can change where it goes.

## Step 5: make the replacement last

Before you print again, decide which kind of code fits.

- **Use a static code** if the address won't change. A menu at yourcafe.com/menu can be updated as often as you like without touching the code, as long as the address stays the same. Nobody can switch a static code off, because there's no company in the middle.
- **Use a dynamic code** if you need to change where it points after printing, or you want scan counts. Before you rely on one, read what that company does to existing codes when a trial ends, when you cancel, and when you go over a limit.
- **If you run your own website**, you can also put a page address you control in the code (like yourcafe.com/qr) and set where it goes from your own site. Then no outside company can break your printed codes.

Always test one printed sample on two phones before printing the full run.

## Where Scanstone fits

[Scanstone's free static generator](/qr-code-generator) makes PNG and SVG codes with no account, and those codes go straight to your link. For editable codes and short links on scst.one, the free plan includes 10 in total and [Pro](/pricing) is $9 USD a month or $79 USD a year. Scanstone doesn't disable redirects because a plan was cancelled, downgraded or went over its limit; that's written into [our terms](/terms). Deleting a code or your account does remove its redirect, and like any dynamic code, it still depends on our redirect service and your destination being up.

If you're dealing with a restaurant menu, the [menu QR code guide](/restaurant-menu-qr-code) covers when a plain link to your menu is enough. For more on how free trials catch people out, see [why some QR codes stop working after a free trial](/blog/qr-code-subscription-trap).

## How to replace your dynamic QR code provider: a checklist

Start free: [Scanstone's free plan](/signup) has 10 editable codes or short links with no card and no trial, and static codes need no account. If you want more than 10, your logo in the code or your own link ending like scst.one/menu, [Pro yearly is $59 USD for the first year](/signup?plan=yearly&offer=launch), then $79 USD a year, and the launch offer ends December 31, 2026.

Whichever provider you pick, work through this in order:

1. **Scan your printed code and read the address.** If it is your own website, it is a static code and nothing needs replacing. If it is a short link on the provider's domain, it is dynamic and depends on them.
2. **Write down the destinations.** Copy each code's destination and name from the old dashboard, and export the scan data if you want to keep it, before the account changes.
3. **Turn off auto-renew, but don't delete anything yet.** Note the date the paid term ends. Deleting a code or the account removes its redirect.
4. **Check whether you control the address in the code.** If the printed code points at your own domain, you can redirect it yourself and no reprint is needed. If it points at the provider's short link, no other company can take it over, and you will need a new code and a reprint.
5. **Pick static if the link won't change.** A static code holds your address in the pattern, so there is nothing to switch off. Use an editable (dynamic) code only if the destination may change or you need scan counts.
6. **Ask the new provider five questions in writing:** what happens to codes if I cancel or the trial ends, is there an ad or preview page before my link, is the price shown per month or per year and what is charged today, can I get a refund and for how long, and are there limits on edits, scans or redirects.
7. **Test, print, replace, and keep the old code live until its paid term ends.** Scan the new code with two phones before it goes to print.

### Providers compared

Prices and policies as published by each provider, USD, checked between November 16 and November 26, 2026. They change, so check the linked page before you pay.

| | Entry paid price | Your code after you cancel | Ad or service page | Edit after printing |
| --- | --- | --- | --- | --- |
| **Scanstone** | Free: 10 editable codes. Pro $9/month or $79/year ([pricing](/pricing)) | Keeps redirecting, written into [terms](/terms) section 2 | None. Plain redirect on every plan | Yes, no edit limit |
| **QR Code Creator** | Basic $11.1/month billed annually, $133.20 for the year ([pricing](https://qrcodecreator.com/pricing)) | Works to the end of the paid term, then dynamic codes show its service page until you buy a plan ([terms](https://qrcodecreator.com/terms)) | Trial dynamic codes lead to its service page after the trial | Yes, while on a paid plan |
| **Bitly** | Free plan "with ads". Core $10/month, billed annually only, $120 ([pricing](https://bitly.com/pages/pricing)) | QR codes never expire; downgrading keeps bit.ly links working ([help](https://support.bitly.com/hc/en-us/articles/12231200298125-Do-Bitly-Codes-ever-expire)) | Free links show a preview page with an ad; paid plans remove it ([help](https://support.bitly.com/hc/en-us/articles/32874287800333-Why-are-there-ads-on-my-links)) | Paid plans only, counted against a monthly redirect limit ([help](https://support.bitly.com/hc/en-us/articles/7995084842765-How-do-I-redirect-a-Bitly-Code)) |
| **QR Code Generator (QRCG, by Bitly)** | Starter $9.99/month billed annually, $119.88 ($19.99 if paid monthly) ([pricing](https://www.qr-code-generator.com/pricing/)) | Redirects for the paid period plus 30 days with no edits, then the account locks and codes go to a service page ([help](https://support.qr-code-generator.com/hc/en-us/articles/7665399659277)) | Trial dynamic codes go to a service page when the 14-day trial ends | Yes, while subscribed |
| **Uniqode** | Essential $9/month billed yearly ([pricing](https://www.uniqode.com/pricing)) | Dynamic codes stop as soon as the subscription ends | Trial dynamic codes are inactive at trial end unless you upgrade | Yes, while subscribed |
| **GetQR** | 7-day trial for $1, then $39.99 per 4 weeks unless cancelled before the trial ends ([terms](https://getqr.com/eula)) | Codes stop redirecting and show a deactivated page ([FAQ](https://docs.getqr.com/faq/general)) | Deactivated page after the subscription ends | Yes, while subscribed |

Read the table as one reader's summary of published policies, not a ranking. Our own row comes from our pricing page and terms, and we are the ones who benefit if you pick us. If you prefer another provider, the checklist above still applies.

## Common questions

### Can a QR code expire on its own?

The printed pattern doesn't expire. A static code keeps working as long as it's readable and the page it links to is up. A dynamic code can stop when the company running its redirect switches it off.

### How do I tell if my QR code is static or dynamic?

Scan it and look at the address before opening it. If it's your own website or file, it's static. If it's a short link on a QR company's domain, it's dynamic and depends on that company.

### Should I put a short link inside a QR code?

Only if you'll need to change where it goes after printing. A short link puts a company between the scan and your page, and if that company retires the link, the code stops working. If your address won't change, a static code that points straight to your own site is the safer choice. If you do need to edit it later, pick a service that says in writing what happens to your links when you stop paying. That includes Scanstone: our scst.one links keep working after you cancel or downgrade, as [our terms](/terms) say, but they still depend on our redirect service being up.

### Can another QR company fix my deactivated code?

No. Only the company whose short link is inside the code can make it work again. Any other service can only give you a new code to print.

### Will reprinting the same link with a new generator fix it?

Only if you encode your real destination address. If you paste the old company's short link into a new code, you get the same dead redirect in a new pattern.

### Why does my code work on my phone but not my customer's?

The print is probably borderline. Older cameras and low light struggle with small, low-contrast or glossy codes. Reprint it larger with a clear margin.

_Sources: [QRCG by Bitly trial deactivation policy](https://support.qr-code-generator.com/hc/en-us/articles/7665013224205-I-received-a-message-saying-that-my-QR-Codes-will-be-deactivated-What-does-that-mean) and [reactivation instructions](https://support.qr-code-generator.com/hc/en-us/articles/7665090677005-How-can-I-reactivate-my-QR-Codes), and [Uniqode's subscription help article](https://docs.uniqode.com/en/articles/17190918-what-happens-to-my-qr-codes-when-my-subscription-changes-or-ends), checked November 13, 2026. Scanstone limits and prices checked against the current site on the same date._
