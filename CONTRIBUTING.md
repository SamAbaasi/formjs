# Add something to the guide

This guide grows when people write down what they found out. You do not need permission to start, and a small correction is as welcome as a whole article.

There are three ways. Take the first one that fits.

## 1. The quick way: fill in a form

You need a GitHub account and five minutes.

- [Report a form-js problem](https://github.com/SamAbaasi/formjs/issues/new?template=form-js-problem.yml) that has no page here.
- [Suggest an article or lesson](https://github.com/SamAbaasi/formjs/issues/new?template=article.yml), or paste a text you have.
- [Say what is wrong on the site](https://github.com/SamAbaasi/formjs/issues/new?template=site.yml).

Anybody can turn a report into a page. The open reports are a good place to find something to write.

## 2. The direct way: edit in the browser

**Change a page.** Every page ends with the button **Improve this page**. It opens the source file on GitHub. Change the text, click **Commit changes**, then **Create pull request**. GitHub makes your own copy of the project for you.

**Write a new page.** Under the list on [Issues](https://samabaasi.github.io/formjs/issues/) there is a link "write the page yourself", and under the list on [Articles](https://samabaasi.github.io/formjs/articles/) "start the page yourself". Both open a new file with the header filled in. Then:

1. Replace every `TODO`.
2. Choose a short name for the page. The file name and the `id` must match: `content/issue/42-my-name.md` has the id `issue/my-name`, and `content/article/24-my-name.md` has the id `article/24-my-name`.
3. Create the pull request. A check reads your file. If it finds a mistake, it shows the file, the field and what it expected.

Two people took the same number? That is no problem. Somebody changes one of them later.

## 3. The full way: run the project

You need Node.js 22 and git.

```bash
git clone https://github.com/YOUR-NAME/formjs.git     # your fork
cd formjs
npm install

npm run new:issue -- "The error text or the problem"   # or: npm run new:article -- "The title"
npm run content     # checks all pages and says what is missing
npm run dev         # shows them at http://localhost:5173
```

After each change in `content/`, run `npm run content` again and reload the page. Commit only your own file: the site builds everything in `public/` itself.

You changed code too? Then run `npx tsc --noEmit` and `npm run test:unit` before the pull request. The [README](README.md) explains the other tests. A lesson needs a lab and steps: see [how a lesson is written](content/meta/lesson-format.md), and suggest it first.

## What a good issue page holds

Look at [an example](content/issue/38-properties-panel-inputs-too-tall.md). One page is about one problem.

| Part | What it says |
|---|---|
| Title | The problem in the words of somebody who has it |
| `symptom` | One line: what you see, with the exact error text. People search for it |
| `seen` | How often it was reported, and where |
| What you see | What happens, and with which versions |
| Why it happens | The cause, and how you know it |
| The fix | The smallest change that helps, with code that runs |
| How to check | How the reader sees that it works now |

Write short sentences and plain words. Many readers learned English as a second language, like many writers here.

**Every claim needs a source.** List it under `sources` in the header:

- `community`: a report or a forum topic, with its `url`.
- `upstream`: the code or the documentation of form-js or another package, with version and lines.
- `test`: a test in this repository that shows it.
- `source`: a file of this repository, with lines.

You are not sure? Say so in the text. "I saw this only with version 2.3.0" is a good sentence.

**The status says who has checked it.** A new page has the status `community-reported`. The site shows "not checked yet" until somebody other than the writer has tried the fix. Then the status becomes `verified-against-source` for an issue, or `original-article` for an article.

**Do not copy** texts from other places. Say it in your own words and link to the original. Leave out private data: passwords, tokens, names of customers or colleagues. A check also refuses a few words that must not appear here. If it stops you by chance, choose a neutral word such as "record" or "request".

## Licence

The code and the texts of this site are under the [MIT licence](LICENSE). When you send something, you agree that it is published under the same licence, and you say that you may do that. The copyright stays yours. MIT also allows that checked pages go into the free PDF book.

---

# For maintainers

A maintainer is somebody with write access to this repository. Nobody here has promised an answer within a certain time.

## Review a pull request

1. **Look at the changed files first.** A new page changes one file in `content/`. Look twice when a pull request also changes `.github/`, `scripts/`, `package.json` or `package-lock.json`.
2. **Start the checks.** For a new contributor, GitHub waits until you click **Approve workflows to run**. They run without secrets and can only read.
3. **Read the page.** Is it one problem? Does each claim have a source, and does the source say that? Is there private data in it?
4. **Try the fix.** You did, and it works: set the status to `verified-against-source` and add your test or the code lines as a source. You cannot try it now: merge it as `community-reported`. An honest page that is not checked helps more than no page.
5. **Merge.** Use "Squash and merge".

## What happens after a merge

Each change on `main` runs `.github/workflows/deploy.yml`: all tests, then the build, then GitHub Pages. The site is new after some minutes. When a check fails, the old site stays online. You see the reason under **Actions**. To publish again without a change, open **Actions > Deploy > Run workflow**.

**The PDF book** is made by hand:

1. `npm run content && npm run book` writes `dist-book/formjs-field-guide.pdf`. It needs Chrome, python3 and pypdf. Pages that are not checked yet stay out.
2. On GitHub, open **Releases > Draft a new release**, make a new tag, and attach the file. Keep the file name: the site links to `formjs-field-guide.pdf` of the latest release.

**A new form-js version:** change the version in `package.json`, run all tests, and look at the pages whose fix depends on the version.

## The weekly list of form-js problems

`.github/workflows/find-issues.yml` looks at public issue lists every Monday and keeps **one** issue in this repository up to date with problems that have no page yet. It writes no pages and nothing in other projects. A person decides:

- Worth a page: click **Start a page** in the list.
- Not worth a page: tick the box. The entry does not come back.

Good to know:

- **It has stopped?** GitHub switches scheduled workflows off after 60 days without activity in a public repository ([GitHub documentation](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)). Open **Actions > Find form-js problems > Enable workflow**.
- **Try it without writing:** `node scripts/community/find-issues.mjs --dry-run`, or **Run workflow** with the box "Only print the list".
- **It cannot reach a project?** It says so in the last line of the list and goes on with the others. It does not send an error mail every week.
- **Change what it reads:** `scripts/community/config.json` has the projects, the number of entries (`items`), the lowest score (`minScore`), and `ignore` for reports that should never come up. The two forums are in it but switched off, because nobody has tried them yet. Do a dry run first.
- **The links in the list go to redirect.github.com** on purpose. A normal link would leave a note in the other project each time.
- **Stop it:** close the issue with the list. Open it again to go on.

## The form-js issues that Ask knows

When the guide has no page about a problem, Ask looks in the titles of the form-js issues and shows the ones that fit, with the version in which the problem was fixed. The list is `public/form-js-issues.json`: number, title, state and version, nothing else.

- **It is new with every publish.** `.github/workflows/deploy.yml` runs `node scripts/community/form-js-issues.mjs` before the build, and publishes every Monday also without a change. The file in the repository is only the reserve for a day without an answer from GitHub; run the script now and then and commit the file.
- **The version** comes from the form-js changelog. An issue that the changelog does not name is shown as "closed", because closed does not always mean fixed.
- **A page is better than a title.** Name the issue as a source (`url`) of your page, and Ask goes to the page instead.
- **It has stopped?** See the 60 days in the part above: **Actions > Deploy > Enable workflow**.

## Add another maintainer

Only the owner of the repository can do this, and it should happen while the owner is still around.

- **Settings > Collaborators > Add people.** A collaborator can review, merge, publish releases and close issues, but cannot change the settings or invite others ([GitHub documentation](https://docs.github.com/en/account-and-profile/setting-up-and-managing-your-personal-account-on-github/managing-user-account-settings/permission-levels-for-a-personal-account-repository)).
- **Name a successor** in the settings of the owner's account. This person can take over the repository when the owner no longer can ([GitHub documentation](https://docs.github.com/en/account-and-profile/setting-up-and-managing-your-personal-account-on-github/managing-access-to-your-personal-repositories/maintaining-ownership-continuity-of-your-personal-accounts-repositories)).

A good candidate has sent a few pull requests that needed little change.

## When the owner cannot be reached

1. **There is another maintainer:** go on as before. Reviews, merges, the site and the releases do not need the owner.
2. **There is none:** open an issue and say that you want to help, and wait a few weeks.
3. **Still no answer:** make a fork and go on there. The MIT licence allows it. Keep the `LICENSE` file with its copyright line. Then:
   - In your fork, open **Actions** and allow the workflows. Under **Settings > Pages**, choose **GitHub Actions** as the source.
   - Search the project for `samabaasi` (upper and lower case) and put in your own addresses. The important places are `src/docs/sourceLinks.mjs`, `.github/workflows/deploy.yml` (`SITE_URL`, and `BASE_PATH` is the name of your repository), `.github/ISSUE_TEMPLATE/` and the `SITE` lines in `scripts/`.
   - Write a comment in an open issue of the old repository that says where the guide goes on, so that people find it.
