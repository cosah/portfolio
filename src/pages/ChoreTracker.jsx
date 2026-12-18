// ChoreTracker is the team case study for Shared Chore Tracker (SI 526,
// PM + UX + Dev Agile Collab Lab, Team JAALS). It is a shared piece: most of the copy is the team's own
// writing from their portfolio doc and final presentation, lightly edited,
// so it is written as "we" where the other case studies say "I". The
// feature walkthrough uses a .feature-row layout (components.css) that
// puts each feature's copy beside its phone screenshots.

import Navbar from '../components/Navbar'
import CaseStudyHero from '../components/CaseStudyHero'
import SectionLabel from '../components/SectionLabel'
import Callout from '../components/Callout'
import DecisionCard from '../components/DecisionCard'
import ContribGrid from '../components/ContribGrid'
import FindingBlock from '../components/FindingBlock'
import GridFrames from '../components/GridFrames'
import ImageSlot from '../components/ImageSlot'
import StatRow from '../components/StatRow'
import TableOfContents from '../components/TableOfContents'
import CaseStudyFooter from '../components/CaseStudyFooter'

import imgHero from '../assets/chore-tracker/hero.jpg'
import imgDemoPoster from '../assets/chore-tracker/demo-poster.jpg'
import imgDemoStart from '../assets/chore-tracker/demo-start.jpg'
import imgChoreList from '../assets/chore-tracker/chore-list.jpg'
import imgAddChore from '../assets/chore-tracker/add-chore.jpg'
import imgPreferences from '../assets/chore-tracker/preferences.jpg'
import imgSchedule from '../assets/chore-tracker/schedule.jpg'
import imgChoreHistory from '../assets/chore-tracker/chore-history.jpg'
import imgHouseholdHistory from '../assets/chore-tracker/household-history.jpg'
import imgManagerVote from '../assets/chore-tracker/manager-vote.jpg'
import imgManagementStyle from '../assets/chore-tracker/management-style.jpg'
import imgJourneyMap from '../assets/chore-tracker/journey-map.png'
import imgDashboard from '../assets/chore-tracker/test-dashboard.jpg'

const LIVE_APP = 'https://si526-team.vercel.app'
const REPO = 'https://github.com/antshep-umich/si526-team'
const DASHBOARD = 'https://antshep-umich.github.io/si526-team/'

const META = [
  { label: 'Course', value: 'SI 526 · PM + UX + Dev Agile Collab Lab' },
  { label: 'Team', value: 'Team JAALS · 5 people' },
  { label: 'Role', value: 'Lead developer, plus one sprint each as UX and PM' },
  { label: 'Stack', value: 'React, Express, Postgres' },
  { label: 'Duration', value: 'Sprint 0 + 4 sprints' },
]

const SECTIONS = [
  { num: 1, label: 'Tell the world', id: 'sec-1' },
  { num: 2, label: 'Product/market fit', id: 'sec-2' },
  { num: 3, label: 'Feature walkthrough', id: 'sec-3' },
  { num: 4, label: 'What\'s different', id: 'sec-4' },
  { num: 5, label: 'Discovery & delivery', id: 'sec-5' },
  { num: 6, label: 'Challenges', id: 'sec-6' },
  { num: 7, label: 'Retros', id: 'sec-7' },
  { num: 8, label: 'Tech', id: 'sec-8' },
  { num: 9, label: 'AI agents', id: 'sec-9' },
  { num: 10, label: 'User testing', id: 'sec-10' },
  { num: 11, label: 'Next steps', id: 'sec-11' },
  { num: 12, label: 'Team', id: 'sec-12' },
]

// Product/market fit. NEEDS is the product vision board's ranked user needs
// (Sprint 0) matched to features on the final presentation's Value Delivery
// slide, which added accountability. `status` is where each stood after
// Sprint 4.
const NEEDS = [
  { need: 'Equal work distribution', feature: 'Household managers choose how chores are assigned: rotate evenly, match member preferences, or assign manually.', status: 'Partly built', tone: 'partial' },
  { need: 'Clear deadlines', feature: 'Due dates on every chore, with overdue chores highlighted.', status: 'Built', tone: 'built' },
  { need: 'Clear work assignments', feature: 'Every chore shows an assignee, and the shared list can be filtered to "All" or "Mine."', status: 'Built', tone: 'built' },
  { need: 'Reminders', feature: 'Due-date reminders.', status: 'Next', tone: 'next' },
  { need: 'Clean visuals', feature: 'Simple chore list, progress bar ("5 of 8 chores done"), and a simple chore form built around the essentials: chore name and assignee.', status: 'Built', tone: 'built' },
  { need: 'Accountability', feature: 'Chore history showing when chores were created and completed.', status: 'Built', tone: 'built' },
]

// The product vision board's business goals, in its order.
const BUSINESS_GOALS = [
  { phase: 'Market share', work: 'Acquiring market share in the co-living marketplace.' },
  { phase: 'Monetization', work: 'Monetization through advertising household-related products (organization, cleaning, upkeep).' },
  { phase: 'Growth', work: 'User growth and network: users onboard other users.' },
]

// From the product vision board's competitors and alternatives table.
const ALTERNATIVES = [
  { name: 'Whiteboards and paper', strengths: 'Visible in shared spaces, easy to edit, and no digital access needed.', weaknesses: 'Must be erased or reprinted to update, requires physical writing, and keeps no log of past chores.' },
  { name: 'Group chats', strengths: 'Easy to access.', weaknesses: 'No structure, messages get buried, and accountability is weak because messages are easy to ignore.' },
  { name: 'Google Sheets', strengths: 'You can see everyone\'s chores at once, and it\'s convenient in the Google environment.', weaknesses: 'No notifications for due dates, requires initial setup, and requires digital access to update.' },
]

// The team's feature walkthrough. `shots` are the screenshots from the
// team's portfolio doc, in the order they appear there.
const FEATURES = [
  {
    ix: '3.1',
    name: 'Shared chore list',
    text: 'Everyone in the house sees the same list. A progress bar at the top shows how many chores are done this week, and you can switch between all chores and your own. Overdue chores are highlighted.',
    shots: [
      { src: imgChoreList, alt: 'Chore list for Maple Street House: a progress bar reading 0 of 5 chores done, an All and Mine switch, and chore cards with one marked Overdue' },
    ],
  },
  {
    ix: '3.2',
    name: 'Adding and assigning chores',
    text: 'On their profile, each housemate picks the kinds of chores they\'d rather do and how much they want to take on each week. When you add a chore and choose a category, the app lists the housemates who prefer that category first, along with how many open chores each of them already has. Chores can repeat daily, weekly, every two weeks, or monthly. When a repeating chore is marked done, the next one is created automatically.',
    shots: [
      { src: imgAddChore, alt: 'Add chore form with the Assigned to list open: You and Jordan under Suggested, each with their open chore count, and Sam under Everyone else' },
      { src: imgPreferences, alt: 'Profile screen with Set chore preferences: buttons for Dishes, Laundry, Vacuuming, Trash and recycling, Bathroom, Yard Work, Cooking and Mopping, four of them selected' },
    ],
  },
  {
    ix: '3.3',
    name: 'Schedule',
    text: 'A week or month calendar of upcoming chores, for the whole house or just for the app user.',
    shots: [
      { src: imgSchedule, alt: 'Schedule in month view for December 2026 with a chore count under each day, and the selected day\'s chores listed below the calendar' },
    ],
  },
  {
    ix: '3.4',
    name: 'Chore details and history',
    text: 'Each chore has its own page with the assignee, status, and dates, plus a log of every change: when it was created, when the due date moved, and each time it was marked done or not done. Chores finished after their due date are marked "Done late."',
    shots: [
      { src: imgChoreHistory, alt: 'Chore history for Wipe down the kitchen counters: a details card with status Done late, and an activity log of Marked done, Marked not done and Due date changed entries' },
    ],
  },
  {
    ix: '3.5',
    name: 'Household history',
    text: 'A weekly or monthly summary of completed, incomplete, and overdue chores, with who each one belonged to. Each person also has a page showing their own history.',
    shots: [
      { src: imgHouseholdHistory, alt: 'Household chore history in monthly view for December 2026: 8 completed, 6 incomplete, 1 overdue, above a list of that month\'s chores' },
    ],
  },
  {
    ix: '3.6',
    name: 'Choosing a household manager',
    text: 'Each house decides the household manager by voting or there can be no manager and anyone can edit. In an election, housemates turn on "Open to nomination" to accept votes, and anyone can change their vote at any time. The person with the most votes gets an invitation and becomes manager only after accepting. The manager can edit and reassign chores, but anyone can still add one. When the manager changes or a chore is reassigned, everyone gets an in-app notice.',
    shots: [
      { src: imgManagerVote, alt: 'Household manager section of the profile: a Your vote picker set to Maya and an Open to nomination switch turned on' },
      { src: imgManagementStyle, alt: 'Who manages chores options: Owner manages, Elect a manager (selected) and No manager, with Save and Cancel buttons' },
    ],
  },
]

// From the final presentation's UX & Dev Workflow slide.
const WORKFLOW = ['User needs', 'User stories + ACs (Jira)', 'Hi-fi designs (Figma)', 'Dev builds', 'Tests linked to ACs', 'Usability testing']

const WORKFLOW_NOTES = [
  { phase: 'What worked', work: 'ACs gave dev a clear target, and tests were checked against them.' },
  { phase: 'What was hard', work: 'Jira ACs and Figma designs sometimes didn\'t match. Usability testing data is hard to gain.' },
]

// From the final presentation's Process Tips slide.
const PROCESS_TIPS = [
  { phase: 'MVP first', work: 'Define the MVP early (create chores, view a shared list, mark chores complete).' },
  { phase: 'One repo', work: 'Work in a shared GitHub repo, so everyone\'s changes live in one place.' },
  { phase: 'Design system early', work: 'Figure out and build design systems early, so that future designs can build off of them.' },
]

// From the final presentation's Underlying Tech and Deployment slides.
const STACK = [
  { phase: 'Frontend', work: 'React + TypeScript, mobile-first.' },
  { phase: 'Backend', work: 'Express JSON API, layered.' },
  { phase: 'Data', work: 'PostgreSQL + Prisma, hosted on Neon, with migrations run on each build.' },
  { phase: 'Accounts', work: 'Better Auth, secure sessions.' },
  { phase: 'Hosting', work: 'Vercel, as serverless functions. Every branch and pull request gets its own site and database copy.' },
  { phase: 'Quality', work: 'GitHub Actions runs tests on every push, and browser tests run on each preview.' },
]

const BUILD_STATS = [
  { label: 'Automated tests', value: '1,005', delta: 'all passing on main, December 3', tone: 'good' },
  { label: 'Backlog items finished', value: '24', delta: 'across four sprints', tone: 'good' },
  { label: 'Stories with tracked ACs', value: '22', delta: 'acceptance criteria kept in the repo', tone: 'info' },
]

// From the final presentation's User Testing slides.
const TEST_LIMITS = [
  { phase: 'Protocol', work: 'We wrote the test protocol before the app was fully finished, so it didn\'t cover everything we built.' },
  { phase: 'Recruiting', work: 'Recruiting user testers was difficult.' },
  { phase: 'Loading', work: 'Loading issues during one test made it difficult to differentiate design vs performance problems.' },
]

const ROLES = [
  { phase: 'PM', work: 'Wrote each epic with a value hypothesis, success metrics, risks, and the evidence behind them. In the last sprint, wrote and ran the usability test protocol.' },
  { phase: 'UX', work: 'Translated user needs into actionable user stories based on research and evidence. Established acceptance criteria to clarify functionality and interactions for dev. Created the style guide, low-fi frames and hi-fidelity designs.' },
  { phase: 'Dev', work: 'Checked each story for feasibility, then built it in a shared GitHub repo, merged by pull request, with tests tagged to the story\'s acceptance criteria.' },
]

// From the final presentation's Proudest Team Accomplishments slide.
const PROUD = [
  'Built a working app from initial planning to a polished final product',
  'Established a shared design system and reusable UI components',
  'Feeling more comfortable working with Jira, specifically getting accurate velocity reports',
  'Gained a lot of practical experience across all product roles',
  'Met the goals of our final sprint despite having a larger workload and holiday schedules',
]

// The marketing video, in a phone over the hero image. The files are the
// team's screen recording cropped to the app (public/): the whole video
// with its narration and captions, and a small silent cut for the hero
// that skips the Log in screen.
const HERO_VIDEO = {
  src: `${import.meta.env.BASE_URL}chore-tracker-demo.mp4`,
  startPoster: imgDemoStart,
  preview: `${import.meta.env.BASE_URL}chore-tracker-demo-preview.mp4`,
  poster: imgDemoPoster,
  captions: `${import.meta.env.BASE_URL}chore-tracker-demo.vtt`,
  title: 'Shared Chore Tracker marketing video',
  length: '45 seconds',
}

export default function ChoreTracker({ onHome }) {
  return (
    <div className="case-study-page">
      <a href="#main-content" className="skip-link">Skip to content</a>
      <Navbar onHome={onHome} slug="chore-tracker" />

      <CaseStudyHero
        kicker="Case Study · Mobile Web App · Fall 2026"
        title="One chore list for the whole house;"
        titleEmphasis="a record of who did what."
        subtitle="Shared Chore Tracker is a mobile web app for people who live together. Five of us, Team JAALS, designed and built it in one semester of agile sprints."
        meta={META}
        heroImage={imgHero}
        heroImageAlt="Five screens from Shared Chore Tracker side by side: chore preferences, the Add chore form, the household chore list, the month schedule and the household chore history"
        heroVideo={HERO_VIDEO}
      />

      <div className="case-study-layout">
        <aside className="toc-rail">
          <TableOfContents sections={SECTIONS} />
        </aside>

        <main id="main-content">

        <div className="section" id="sec-1">
          <SectionLabel num={1}>What we want to tell the world</SectionLabel>
          <h2>Splitting chores is one of the most common things housemates fight about.</h2>
          <div className="body-text">
            <p>In our interviews, people told us they were keeping track on whiteboards, in group chats, or in Google Sheets. None of these keep a reliable record, and none of them remind anyone. We built our app so a household can divide chores evenly, see what's due, and check who actually did what.</p>
            <p>
              The app is live at <a href={LIVE_APP} target="_blank" rel="noreferrer">si526-team.vercel.app</a>, and the code is on <a href={REPO} target="_blank" rel="noreferrer">GitHub</a>.
            </p>
          </div>
        </div>

        <div className="section" id="sec-2">
          <SectionLabel num={2}>Product/market fit</SectionLabel>
          <h2>We built it for anybody who lives with other people, starting with college students in shared housing.</h2>
          <div className="body-text">
            <p>Our first market is college students in shared housing in Ann Arbor. After that come apartment leases, co-ops, and Greek houses. Most of these households are not families, but families can potentially use it too.</p>
          </div>
          <FindingBlock label="Value proposition">
            For shared-housing members who split household chores, Shared Chore Tracker is a calendar, assignment tool and reminder system that helps groups coordinate chores and communicate in a timely, respectful way.
          </FindingBlock>

          <h3>What housemates need, and what the app does about it</h3>
          <div className="body-text">
            <p>In Sprint 0 we ranked five user needs, with equal work distribution as the most important, and later added accountability. Each need is matched to a feature, with its status after Sprint 4.</p>
          </div>
          <div className="issues-table fit-needs" role="table" aria-label="User needs, the feature that answers each one, and whether it is built">
            <div className="issues-row header" role="row">
              <div role="columnheader">Need</div>
              <div role="columnheader">Feature</div>
              <div role="columnheader">Status</div>
            </div>
            {NEEDS.map((n) => (
              <div key={n.need} className="issues-row" role="row">
                <div className="fit-name" role="cell">{n.need}</div>
                <div className="fit-cell" role="cell">{n.feature}</div>
                <div className={`fit-status ${n.tone}`} role="cell">{n.status}</div>
              </div>
            ))}
          </div>
          <div className="body-text">
            <p>Two of these are not finished. The app suggests who should take a new chore, but it doesn't assign chores on its own. It also has no due-date reminders yet. Both are in our next steps.</p>
          </div>

          <h3>What people use today</h3>
          <div className="issues-table fit-alts" role="table" aria-label="Strengths and weaknesses of what housemates use today to track chores">
            <div className="issues-row header" role="row">
              <div role="columnheader">Alternative</div>
              <div role="columnheader">Strengths</div>
              <div role="columnheader">Weaknesses</div>
            </div>
            {ALTERNATIVES.map((a) => (
              <div key={a.name} className="issues-row" role="row">
                <div className="fit-name" role="cell">{a.name}</div>
                <div className="fit-cell" role="cell" data-label="Strengths">{a.strengths}</div>
                <div className="fit-cell" role="cell" data-label="Weaknesses">{a.weaknesses}</div>
              </div>
            ))}
          </div>
          <FindingBlock label="What success looks like for a household">
            Success would look like a clearly defined chore structure that a group of people can agreeably complete without conflicts. An even split of work, distributed between a group of people. All parties completing the correct chores by the time they need to be done.
          </FindingBlock>

          <h3>Business goals</h3>
          <div className="body-text">
            <p>We set three business goals in Sprint 0. None of them has been tested yet.</p>
          </div>
          <ContribGrid items={BUSINESS_GOALS} />
        </div>

        <div className="section" id="sec-3">
          <SectionLabel num={3}>Feature walkthrough</SectionLabel>
          <h2>What the app does, screen by screen.</h2>
          {FEATURES.map((f) => (
            <div key={f.ix} className="feature-row">
              <div className="feature-copy">
                <p className="feature-ix">{f.ix}</p>
                <h3>{f.name}</h3>
                <div className="body-text">
                  <p>{f.text}</p>
                </div>
              </div>
              <GridFrames items={f.shots} cols={f.shots.length === 2 ? 2 : 1} />
            </div>
          ))}
        </div>

        <div className="section" id="sec-4">
          <SectionLabel num={4}>What makes it different</SectionLabel>
          <h2>A regular to-do app assumes everyone agrees on who does what.</h2>
          <div className="body-text">
            <p>Living together doesn't work that way, so we designed around three problems we heard about in research.</p>
          </div>
          <DecisionCard number={1} title="People want the work split evenly, and it's hard to see whether it is.">
            <p>Our app tracks each person's preferences and current load, and uses both when suggesting who should take a new chore.</p>
          </DecisionCard>
          <DecisionCard number={2} title="People remember their own contributions better than everyone else's.">
            <p>Our research showed housemates tend to overestimate how much they do. The chore history gives the house a record they can all check instead of arguing from memory.</p>
          </DecisionCard>
          <DecisionCard number={3} title="Someone has to have the final say on assignments, and it often ends up being whoever cares most.">
            <p>We let the household pick how that works, including holding a vote.</p>
          </DecisionCard>
        </div>

        <div className="section" id="sec-5">
          <SectionLabel num={5}>Discovery & delivery process</SectionLabel>
          <h2>Keep research ahead of building.</h2>
          <div className="body-text">
            <p>Our discovery insights became user stories, and each story got Figma screens and acceptance criteria. We ran a Sprint 0 to set up, then four sprints. In each one the team split into PM, UX, and dev roles, and the work moved through the same six steps.</p>
          </div>
          <div className="tool-row">
            {WORKFLOW.map((step, i) => (
              <span key={step} className="tool-tag">{i + 1}. {step}</span>
            ))}
          </div>
          <FindingBlock label="SCRUM-7 · View a chore list · AC4">
            A chore past its due date is highlighted and shows an "Overdue" chip.
          </FindingBlock>
          <div className="body-text">
            <p>That criterion is from our Jira story for the chore list. UX wrote criteria like it for each story, and dev built to them and wrote tests that name the criterion they check.</p>
          </div>
          <ContribGrid items={WORKFLOW_NOTES} />
          <h3>Process tips</h3>
          <ContribGrid items={PROCESS_TIPS} />
        </div>

        <div className="section" id="sec-6">
          <SectionLabel num={6}>Challenges faced</SectionLabel>
          <h2>A handful of challenges required us to rethink our approach.</h2>
          <h3>Getting used to new tools</h3>
          <div className="body-text">
            <p>Many people were new to tools such as Jira; starting off the project after only one session on how to use Jira was a bit fast and caused a few problems in our reports, such as getting an accurate velocity report.</p>
            <p>Over the course of the project, our team slowly adapted and grew more confident navigating the backlog and estimating story points. By our third sprint, our velocity report looked correct for the first time. Working through these issues together helped us feel much more comfortable with Jira by the end of the semester.</p>
          </div>
          <h3>Developer roles</h3>
          <div className="body-text">
            <p>Many people in our team weren't as confident in their development skills, so it was a bit harder to navigate things such as the dev work and even calculating the estimated points needed for each sprint.</p>
            <p>However, this was quickly solved with team communication and the use of external resources, such as AI. Our team was able to use AI effectively to solve problems and better understand the dev work. Developers also paired up and reached out to each other and other team members when they got stuck, which helped us know where everyone stood and whether any help was needed.</p>
          </div>
          <h3>Busy schedules</h3>
          <div className="body-text">
            <p>Everyone on our team had different class and work schedules, so it was difficult to find times when we could all meet. Because of this, our tasks often didn't get started until several days into the sprint, which gave us less time to collaborate and make changes. Holidays, illnesses, and Thanksgiving break later in the semester also made it harder to meet and stay on track.</p>
            <p>However, our team adjusted by giving each other flexibility when needed and switching to hybrid stand-ups, which worked better for everyone's schedules and circumstances. We also kept each other updated through Slack and our group chat, so we could check in with each other mid-sprint and make sure everyone was on the same page.</p>
          </div>
        </div>

        <div className="section" id="sec-7">
          <SectionLabel num={7}>What our retros changed</SectionLabel>
          <h2>We finished 2, 7, 4, and 11 backlog items in Sprints 1 to 4.</h2>
          <div className="body-text">
            <p>We drew our retros as a hot air balloon. Sandbags are what held a sprint down, and fire is what we did about it.</p>
          </div>
          <ImageSlot
            id="7.1"
            src={imgJourneyMap}
            alt="Journey map of five sprints drawn as a hot air balloon that dips in Sprint 1 and climbs through Sprint 4. Sprint 0: started late, with no time for interviews before the problem statement; epics written, Jira set up, everyone on the same page. Sprint 1: Jira confusion, a complex stack, slow backend subtasks; hybrid stand-ups, AI help on backend, first end-to-end test passing; 2 items finished. Sprint 2: work started days into the sprint and Figma frames came late; clear task split, ready Figma components, acceptance criteria test dashboard; 7 items finished. Sprint 3: holidays, illness and busier class schedules; built the backlog together, asked across roles, fixed bugs fast; 4 items finished. Sprint 4: Thanksgiving break, biggest workload, testers hard to reach; work split before break, mid-sprint check-ins, extra week; 11 items finished."
            caption="Our agile journey map. Each sprint lists what held it back, what we did about it, and how many backlog items it finished."
            aspect="21x9"
            contain
          />
          <div className="body-text">
            <p>Sprint 1 was our slowest. Jira was new to many of us, the stack was complex, and backend subtasks moved slowly, so we switched to hybrid stand-ups and used AI to help with the backend. In Sprint 2 work still started a few days in and the Figma frames came late. After that we split tasks more clearly and had Figma components ready before dev needed them.</p>
            <p>Sprint 3 fell over holidays, and some of us were sick or had busier class schedules, so we built the backlog together and asked for help across roles. For Sprint 4 we split the work before Thanksgiving break, added mid-sprint check-ins, and took an extra week.</p>
          </div>
        </div>

        <div className="section" id="sec-8">
          <SectionLabel num={8}>Underlying tech</SectionLabel>
          <h2>The app runs on React, Express, and Postgres.</h2>
          <ContribGrid items={STACK} />
          <div className="body-text">
            <p>Every branch gets a preview deploy on Vercel, so we can see and evaluate changes before merging to main.</p>
            <p>Jira stories and acceptance criteria feed a <a href={DASHBOARD} target="_blank" rel="noreferrer">test dashboard</a> that visualizes progress of unit and end to end testing. It streamlined our delivery reports because it gave us a visual check of automated acceptance criteria testing.</p>
          </div>
          <ImageSlot
            id="8.1"
            src={imgDashboard}
            alt="Test dashboard reading Main is passing, all 1,005 tests passed on the latest run, above a bar chart of tests on main growing from about 500 on October 29 to about 1,000 on December 3"
            caption="The test dashboard on December 3. The chart is the number of tests on main after each run."
            aspect="16x9"
          />
          <StatRow stats={BUILD_STATS} />
        </div>

        <div className="section" id="sec-9">
          <SectionLabel num={9}>Building with AI agents</SectionLabel>
          <h2>AI coding agents wrote much of the code, and we checked it against our acceptance criteria.</h2>
          <div className="body-text">
            <p>Many of us were not confident developers, so a large share of the code came from AI coding agents working in our repo. The agents read the Jira stories and the Figma file through MCP connections, so they worked from the same acceptance criteria and designs we did. A file in the repo, AGENTS.md, told them how the project is laid out and what the team had already decided.</p>
          </div>
          <FindingBlock label="Tech tip">
            Utilize Jira and Figma MCP connections to raise fidelity of agent developers.
          </FindingBlock>
          <div className="body-text">
            <p>Agent-written code had to pass the same checks as ours. Each story's acceptance criteria are kept in the repo, and the tests that check a criterion carry the story's Jira key. The dashboard lists every story and shows which criteria have a passing test. If one of those tests failed, the agents were told to report it and not change the test.</p>
            <p>Sometimes a story, the Figma design and the build disagreed. The agents were told to stop and ask us which was right. We wrote each decision down in a list in the repo, and by the end it had more than 60 rows.</p>
          </div>
        </div>

        <div className="section" id="sec-10">
          <SectionLabel num={10}>User testing</SectionLabel>
          <h2>Both testers did 9 out of 10 tasks without help.</h2>
          <Callout
            tone="good"
            stat="9/10"
            label="Tasks without help · 2 testers · 10 tasks"
            title="Both liked how simple the app is."
          >
            <p>The Personal History page was not the first place users went to when trying to find their own chore history. History dates in the Household Chore History page were confusing. P2 mentioned only seeing the password rules after a failed sign-up. P1 had loading issues.</p>
          </Callout>
          <h3>Limitations</h3>
          <ContribGrid items={TEST_LIMITS} />
        </div>

        <div className="section" id="sec-11">
          <SectionLabel num={11}>Next steps</SectionLabel>
          <h2>What we'd build and test next.</h2>
          <DecisionCard number={1} title="Automatic assignment">
            <p>Houses can already choose "Rotate evenly" or "Match preferences," but the app doesn't assign chores on its own yet. That's the next piece, and we'd like it to take each person's availability into account too.</p>
          </DecisionCard>
          <DecisionCard number={2} title="Reminders outside the app">
            <p>Email or push reminders before a chore is due, as well as password reset by email.</p>
          </DecisionCard>
          <DecisionCard number={3} title="Fixes from usability testing">
            <p>Both testers finished 9 of 10 tasks without help, and they showed us three things to fix: personal history was hard to find, the dates on the household history page were confusing, and password rules only appeared after a failed sign-up.</p>
          </DecisionCard>
          <DecisionCard number={4} title="More testing">
            <p>We want to run a new round on a stable release with the full feature set and more participants, both in person and through platforms like UserTesting.</p>
          </DecisionCard>
        </div>

        <div className="section" id="sec-12">
          <SectionLabel num={12}>The team</SectionLabel>
          <h2>Team JAALS: Jennifer, Shivani, Ankun, Anthony and Louise.</h2>
          <div className="body-text">
            <p>We built the app in SI 526, the PM + UX + Dev Agile Collab Lab. Every sprint had PM, UX, and dev work, and people moved between those roles during the semester.</p>
          </div>
          <ContribGrid items={ROLES} />
          <h3>Proudest team accomplishments</h3>
          <ContribGrid items={PROUD.map((work) => ({ work }))} />
        </div>

        </main>
      </div>

      <CaseStudyFooter slug="chore-tracker · si-526" />
    </div>
  )
}
