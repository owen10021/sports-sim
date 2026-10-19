/**
 * GM Academy: permanent, static help. Every topic answers the same three questions the
 * product promises everywhere: What does this mean? Why does this matter? How was this
 * determined? Content is plain data; it never reads or changes the world.
 */

export const HELP_QUESTIONS = Object.freeze({
  meaning: 'What does this mean?',
  matters: 'Why does this matter?',
  determined: 'How was this determined?',
});

export interface HelpTopic {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly meaning: string;
  readonly matters: string;
  readonly determined: string;
}

const topic = (value: HelpTopic): HelpTopic => Object.freeze(value);

export const HELP_TOPICS: readonly HelpTopic[] = Object.freeze([
  topic({
    id: 'command-center',
    title: 'Your Command Center',
    summary: 'The home screen for your club.',
    meaning:
      'The Command Center is where each day starts. It shows what needs your decision, what has changed, what comes next and a little of what is happening around the league.',
    matters:
      'You run the club by deciding, not by watching. The screen puts decisions first and goes quiet when nothing needs you, so a calm day looks calm.',
    determined:
      'Everything here is built from your own club’s records and from public league results. Other clubs’ private plans never appear.',
  }),
  topic({
    id: 'needs-you',
    title: 'Needs you',
    summary: 'Decisions only you can make right now.',
    meaning:
      'Needs you lists decisions waiting on you, such as a game plan that is due or a proposal waiting for your approval.',
    matters:
      'Time will not move past a decision you owe. A waiting decision holds up Continue, so the list stays short on purpose.',
    determined:
      'An item appears only when a real deadline or approval exists in your club’s records. Nothing is added to create urgency.',
  }),
  topic({
    id: 'continue',
    title: 'Continue',
    summary: 'Move the calendar to the next meaningful stop.',
    meaning:
      'Continue moves the calendar forward to the next meaningful stop and then waits for you.',
    matters:
      'It saves you from tapping through quiet days, and it never skips a game or a decision.',
    determined:
      'The next stop is the earliest of: a decision you owe, the next scheduled game anywhere in the league, one of your own proposal deadlines, or the longest stretch the league allows at once. Closing the app never moves time.',
  }),
  topic({
    id: 'authority',
    title: 'Who can decide what',
    summary: 'Rights held by people in your organization.',
    meaning:
      'Each person in your organization holds specific rights to propose, advise, approve, veto, execute or communicate about a kind of decision.',
    matters:
      'A decision you cannot make yourself can still be proposed to the person who can. Some actions are shown but unavailable because you do not hold the right.',
    determined:
      'Rights come from the roles and agreements recorded in your organization. The game checks them again every time you act.',
  }),
  topic({
    id: 'information',
    title: 'What you know',
    summary: 'Information comes with how sure it is.',
    meaning:
      'You see what your organization has actually learned, along with how sure it is. A figure shown with less precision is known with less precision.',
    matters:
      'Good decisions weigh uncertain information, so the game shows how much to trust each number instead of one confident answer.',
    determined:
      'Views are built from your club’s own reports and from public facts. They are never colored by anything your organization could not know.',
  }),
  topic({
    id: 'saving',
    title: 'Saving and recovery',
    summary: 'Your career saves itself.',
    meaning:
      'Your career saves automatically after every decision and every move of the calendar.',
    matters:
      'You can close the app at any time and return to exactly where you left off.',
    determined:
      'Every save is checked when it is written and again when the career opens. If a save cannot be trusted, the game tells you and explains which earlier verified save it restored.',
  }),
  topic({
    id: 'guidance',
    title: 'Guidance modes',
    summary: 'How much the game teaches.',
    meaning:
      'Guided GM explains new systems as they appear, Light Guidance explains only important or unfamiliar ones, and Veteran stays out of the way.',
    matters:
      'You can change it at any time. It changes how much you are told, never how the league behaves.',
    determined:
      'The mode is a personal setting stored on your iPhone. It does not touch the simulation or anything any other club does.',
  }),
]);

export function findHelpTopic(id: string): HelpTopic | null {
  return HELP_TOPICS.find((t) => t.id === id) ?? null;
}
