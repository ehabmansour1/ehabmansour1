// Live data from the GitHub API. Only public repositories are read.
const QUERY = `query($login:String!){user(login:$login){
  contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date weekday contributionCount}}}}
  repositories(first:100,privacy:PUBLIC,isFork:false,ownerAffiliations:OWNER,orderBy:{field:PUSHED_AT,direction:DESC}){nodes{
    name url description homepageUrl pushedAt isArchived stargazerCount
    releases(first:50,orderBy:{field:CREATED_AT,direction:DESC}){nodes{tagName isDraft isPrerelease releaseAssets(first:30){nodes{downloadCount}}}}}}}}`;

// GitHub sometimes accepts a connection and never answers, so each try has a time limit.
async function ask(payload, token, tries = 4) {
  for (let n = 1; ; n++) {
    try {
      const res = await fetch('https://api.github.com/graphql', {
        method: 'POST', signal: AbortSignal.timeout(15_000), body: JSON.stringify(payload),
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', 'user-agent': 'profile-readme' },
      });
      const body = await res.json();
      if (!res.ok || body.errors) throw new Error(`GitHub API: ${res.status} ${JSON.stringify(body.errors ?? body)}`);
      return body;
    } catch (e) {
      if (n === tries) throw e;
      console.warn(`Try ${n} failed (${e.message}), trying again`);
      await new Promise((r) => setTimeout(r, n * 2000));
    }
  }
}

export async function load(login, token) {
  const body = await ask({ query: QUERY, variables: { login } }, token);
  const u = body.data.user, cal = u.contributionsCollection.contributionCalendar;
  const weeks = cal.weeks.map((w) => w.contributionDays.map((d) => ({ date: d.date, day: d.weekday, count: d.contributionCount })));
  const days = weeks.flat();
  let longest = 0, run = 0;
  for (const d of days) { run = d.count ? run + 1 : 0; longest = Math.max(longest, run); }
  // today may still be empty, so an empty last day does not end the streak
  let current = 0;
  for (let i = days.length - 1 - (days.at(-1).count ? 0 : 1); i >= 0 && days[i].count; i--) current++;
  const best = days.reduce((a, b) => (b.count > a.count ? b : a));
  const repos = u.repositories.nodes.filter((r) => !r.isArchived).map((r) => {
    const rel = r.releases.nodes.filter((x) => !x.isDraft);
    return {
      name: r.name, url: r.url, home: r.homepageUrl, about: r.description, pushed: r.pushedAt, stars: r.stargazerCount,
      version: (rel.find((x) => !x.isPrerelease) ?? rel[0])?.tagName.match(/\d+(\.\d+)+/)?.[0] ?? null,
      downloads: rel.flatMap((x) => x.releaseAssets.nodes).reduce((n, a) => n + a.downloadCount, 0),
    };
  });
  return { calendar: { total: cal.totalContributions, weeks, best, longest, current, active: days.filter((d) => d.count).length }, repos };
}
