# Indeed scripts

Collect every job on an Indeed search, then apply with **Indeed Apply**, from the browser using two **bookmarklets** (plus an optional userscript so you never click inside the apply tab). You don't need an API key, a password, or any third-party app.

| Script | Where you run it | What it does |
| --- | --- | --- |
| `indeed-collect-jobs.bookmarklet` | An Indeed **search results** page | Saves every job on the page, then walks through all the following pages in a popup and saves those too |
| `indeed-auto-apply.bookmarklet` | Two places: any `in.indeed.com` page, **and** the Indeed Apply page the worker tab lands on | One script that works out where it is. On `in.indeed.com` it opens each saved job and clicks **Apply with Indeed**. On the Indeed Apply page it clicks Continue / Submit (your original `auto-apply` loop) and reports back |
| `indeed-auto-fill.user.js` | Tampermonkey (optional) | Starts the form-filler **by itself** in the worker tab, so you never click anything there. Needs a one-time install, see [Optional: no clicking at all](#optional-no-clicking-at-all) |

Both save their progress in `localStorage`, so you can stop and resume any time.

> ☕ Did this save you hours of clicking? [**Sponsor me on GitHub**](https://github.com/sponsors/khemssharma) and I'll keep these scripts working when Indeed changes things.

> ⚠️ **Read this first.** Indeed's Terms of Use don't allow automated activity, and Indeed may ask you to solve a verification check or limit your account. These scripts go slowly and stop on their own when Indeed pushes back, but running them is **at your own risk**. Use them only on your own account, and only for jobs you really want. An application you didn't mean to send can't be taken back.

> **Status.** The selectors were checked against saved copies of an Indeed search page and a job page, and the logic was tested against simulated pages. It has not been run against live Indeed, and the Indeed Apply form itself was not available to inspect. If a step fails, see [Troubleshooting](#troubleshooting).

---

## How it works

```
 search page ──► [1 collect] ──► popup walks page 2, 3, 4 … until no "Next"
                                        │
                                  saved job list
                                        │
 any indeed page ─► [2 auto-apply] ──► worker tab opens job 1 ──► clicks "Apply with Indeed"
                                        │                          │
                                        │                   Indeed Apply page opens
                                        │                          │
                                        │             you click the same [2 auto-apply] in that tab
                                        │                          │
                                        └── "applied" / "needs input" ◄── it clicks through the form
                                        │
                                  next job …
```

**Why you click the bookmarklet in each worker tab.** The job page is on `in.indeed.com`, but the Indeed Apply form is on `smartapply.indeed.com`. A browser never lets a script on one site reach into a page on another site. So script 2 can open the job and click **Apply with Indeed**, but it can't type into the form. A bookmarklet only runs when you click it, so you click `indeed-auto-apply` once more in each worker tab. Because it is one script, it notices it is now on the Indeed Apply page and switches to form-filling mode. It fills in the form on its own and tells the first tab when it's done. To skip even that click, install the [userscript](#optional-no-clicking-at-all): then the first tab starts the form-filler for you.

## 1. Install the bookmarklets

1. Show the bookmarks bar with **Ctrl+Shift+B**. Keep it visible: you need it in the worker tab.
2. Right-click it and choose **Add page…**
3. Give it any name. In **URL**, paste the **whole one-line contents** of the `.bookmarklet` file.

   Chrome sometimes removes `javascript:` from the start when you paste. If it does, type it back in.

4. Repeat for the second file.
5. Allow popups for indeed.com when Chrome asks.

---

## Optional: no clicking at all

Without this, you click `indeed-auto-apply` once in every worker tab. With it, you click nothing after pressing **START**.

A bookmarklet can only run when you click it, and a browser won't let a script on `in.indeed.com` run code inside `smartapply.indeed.com`. A userscript manager (Tampermonkey) can run a script on `smartapply.indeed.com` by itself, so it covers that last click.

1. Install the **Tampermonkey** extension.
2. Tampermonkey icon → **Create a new script**, delete the template, paste the whole of `indeed-auto-fill.user.js`, and press **Ctrl+S**.
3. If your Chrome version asks, open the extension's details page and turn on **Allow user scripts**.

That's it. While the first tab waits, it sends a short "start" message to the worker tab every 2 seconds. The userscript starts the form-filler as soon as it hears it, and the panel changes to *Auto-fill running*.

The userscript does nothing on its own. It only starts when it gets that message **from the tab that opened it**, and only from an Indeed site. Applying to a job by hand in a normal tab is never touched.

---

## 2. Collect the jobs

1. Open Indeed, search for what you want, and set your filters (location, date posted, remote, and so on). The script follows whatever search you have open.
2. Click the **indeed-collect-jobs** bookmarklet. A teal panel appears.
3. Fill in the options, then press **START**.

| Option | Meaning |
| --- | --- |
| Keep only jobs mentioning | Comma list, for example `react, node, full stack`. A job is kept if its title, company or snippet contains any of them. Leave empty to keep everything |
| Skip jobs mentioning | Comma list, for example `intern, sales, accountant`. A match drops the job |
| Only jobs marked "Easily apply" | On by default. Only these jobs have **Apply with Indeed**, so the others can't be applied to by script 2 |
| Skip sponsored jobs | Drops paid listings |
| Max pages per run | Stops after this many pages. Press START again to continue |

What happens:

- The jobs on your current page are saved first.
- A popup then opens the next page, saves its jobs, and carries on until there's no **Next** button.
- Each job is saved once, even if it shows up on several pages. The saved link is the clean form `…/viewjob?jk=<id>`, not Indeed's tracking redirect.
- It waits 2.5–5 seconds between pages.

**COPY job links** puts the list on your clipboard. **START OVER (keep jobs)** forgets which page you were on, so the next START begins from the page you have open. It does not delete saved jobs.

## 3. Apply

1. Open any page on the same Indeed site you collected from (for example `https://in.indeed.com`). **Keep this tab open** and don't navigate away from it.
2. Click the **indeed-auto-apply** bookmarklet. An orange panel appears.
3. Set **Max applications this run** (the default is 20), then press **START**.
4. A worker tab opens. For each saved job the script:
   1. opens the job page,
   2. checks for the **Apply with Indeed** button,
   3. skips the job if there isn't one (company-site applications, jobs already applied to, closed jobs),
   4. clicks the button, and the worker tab becomes the Indeed Apply form.
5. **Without the userscript:** in the worker tab, click the same `indeed-auto-apply` bookmarklet. The panel in the first tab tells you when it's waiting for that. **With the userscript:** nothing to do, it starts by itself.
6. In that tab it clicks **Continue** and **Submit your application** like your `auto-apply` script, then reports back. The apply script waits 12–25 seconds and moves to the next job.

> **Tip.** Drag the worker tab out into its own window and put it beside the first one. Browsers slow down the timers of tabs you can't see, which makes the apply script react late. The worker keeps working after you move it.

### What happens to each job

| Result | Meaning |
| --- | --- |
| **Applied** | The form was submitted. If the confirmation page wasn't recognised but **Submit your application** was clicked, it's still listed as applied, with a note |
| **Needs your input** | The form has questions the script can't answer. It never guesses answers. Open the link in the panel later and answer them yourself. With **Pause when a job needs my answers** ticked, it stops there so you can answer straight away |
| **Skipped** | No **Apply with Indeed** button, already applied, job closed, or you pressed **SKIP this job** |
| **Failed** | The page didn't load, or the apply tab never answered, or the form got stuck for another reason |

The panel lists every job under its result, with links.

---

## Safety built in

- **Slow by design.** Random pauses between pages, between jobs, and between clicks inside the form.
- **Run limit.** It stops after the number of applications you set.
- **Stops on its own** if Indeed shows a verification page, if the popup or worker tab is closed, or if 3 jobs fail in a row.
- **Resumable.** Press **START** again, even hours later. Jobs that already have a result are never opened again.
- **Never answers employer questions.** If clicking **Continue** 2–3 times doesn't move the form forward, it stops and marks the job **Needs your input**.
- **Won't run on the wrong page.** The form-filling mode only starts on the Indeed Apply site (`smartapply.indeed.com`), so an "Apply now" button on a job listing is never clicked by it.
- **The userscript can't start itself.** It only starts when the apply script asks, from the tab that opened it.
- **Runs only in your browser.** No data is sent anywhere.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| Nothing happens when you click the bookmark | Check that the URL starts with `javascript:` |
| *"Popup blocked"* | Allow popups for indeed.com, then press START again |
| *"No job cards on this page"* | You're not on a search results page. Run a search first |
| *"Indeed is asking for a verification check"* | Solve it in the popup or worker tab, then press START. The scripts don't try to get around it. If it keeps coming back, stop for the day |
| The panel says *waiting for you to click the bookmarklet* | Click the `indeed-auto-apply` bookmarklet in the worker tab. After 5 minutes of silence the job is marked Failed and the script moves on |
| The userscript is installed but the panel keeps saying *Waiting for auto-fill to start* | Check that Tampermonkey and the script are both switched on, that the script header matches `https://smartapply.indeed.com/*`, and that **Allow user scripts** is on if Chrome asks. Reload the worker tab. Until it works, click the `indeed-auto-apply` bookmarklet in the worker tab as usual |
| *"The worker tab was detached right after Indeed Apply opened"* | Your browser cut the link between the two tabs when it opened the Indeed Apply page. The apply script can't hear back from `indeed-auto-apply` in that case, so automatic advancing won't work. You can still use `indeed-collect-jobs`, and click `indeed-auto-apply` by hand on each Apply page |
| *"The saved jobs belong to …"* | You collected on one Indeed site (for example `in.indeed.com`) and ran the apply script on another. Open the site named in the message |
| Many jobs marked **Needs your input** | Those jobs have employer questions. Answer them from the links in the panel |
| Lots of *Failed* | Indeed probably changed its layout or is limiting you. Stop, wait a few hours, and try again. See [What the scripts rely on](#what-the-scripts-rely-on) |

## Start over

The scripts save their progress in the `localStorage` of the Indeed site you run them on (for example `in.indeed.com`).

| Bookmarklet | Saved keys |
| --- | --- |
| indeed-collect-jobs | `ij_jobs` (saved jobs), `ij_cstate` (next page to collect), `ij_cstats`, `ij_opts` |
| indeed-auto-apply | `ij_status` (result of every job), `ij_aopts` |

Open the Indeed site, press **F12**, open **Console**, and run one of these.

If Chrome blocks pasting into the console, type `allow pasting` and press Enter first.

**Apply to the same jobs again (forget the results, keep the list):**

```js
localStorage.removeItem('ij_status');
```

**Start a new search from scratch (wipe everything):**

```js
Object.keys(localStorage).filter(k => k.startsWith('ij_')).forEach(k => localStorage.removeItem(k));
```

Reload the page to close the panel, then click the bookmarklet again.

---

## What the scripts rely on

If Indeed changes its pages, these are the places to look.

| Script | Looks for |
| --- | --- |
| collect | job links: `a.jcs-JobTitle[data-jk]` · company: `[data-testid="company-name"]` · location: `[data-testid="text-location"]` · next page: `a[data-testid="pagination-page-next"]` or `a[aria-label="Next Page"]` · "Easily apply" text on the card · sponsored: link id starting `sj_` or a `/pagead/` link |
| auto-apply (job-opening mode) | page loaded: `[data-testid="viewjob-main-content"]` · button: `[data-testid="viewjob-indeed-apply"]`, or any link/button reading *Apply with Indeed* · already applied: *Applied* inside `[data-testid="primary-apply-action"]` |
| auto-apply (form-filling mode) | the original `auto-apply.bookmarklet` loop: any `span` or `div` whose text is exactly *Continue*, *Submit your application* or *Apply now*, then its closest button or link · stuck check: page address, first heading and field count don't change after a click, or a field has `aria-invalid="true"` · done: confirmation text, a `postapply` or `confirmation` address, or no button left after submitting |

## Editing the scripts

The `.bookmarklet` files are minified. The readable versions are in `src/`, and `build.mjs` also writes `indeed-auto-fill.user.js` from `src/fill.js`. To rebuild after an edit:

```bash
npm i terser
node build.mjs
```

The build fails if the result contains a `%` (browsers decode it inside bookmarklet URLs) or isn't a single line.

---

## ❤️ Support

These scripts are free. If they saved you time, you can say thanks by [**sponsoring me on GitHub**](https://github.com/sponsors/khemssharma) or by starring ⭐ the repo. Sponsors keep the scripts maintained when Indeed changes its layout.
