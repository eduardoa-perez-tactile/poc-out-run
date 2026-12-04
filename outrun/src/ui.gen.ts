// @generated — do not edit. Regenerate with `pnpm gen` (tools/bindgen).
// This project's UI documents (ui/**/*.ui.json, ADR 0122) as types: `<Widget doc="…">` checks its
// props, codeAreas and refs against them. Types only: nothing imports this file at run time.
// Events are the names `onIntent` hears: `<id>` is the placing `<Widget>`'s `id` or `eventKey` (else a slug of
// its first text property's value, else the document's name), or in a document the use's key; `<item>` is a
// Repeat item's key.
import type { LocText } from '@gameengine/ui';

declare module '@gameengine/ui' {
  interface UiDocumentTypes {
    /**
     * Controls help backdrop: a view, screen (ui/docs/controls-help-backdrop.ui.json)
     *
     * Properties: none
     * Events: none
     * Code areas: none
     * Refs: none
     */
    'controls-help-backdrop': {
      props: {};
      areas: never;
      refs: never;
    };
    /**
     * Controls help screen: a view, screen (ui/docs/controls-help-screen.ui.json)
     *
     * Properties:
     *   - `left`: text, default "TURN LEFT : LEFT"
     *   - `right`: text, default "TURN RIGHT : RIGHT"
     *   - `throttle`: text, default "ACCELERATE : UP"
     *   - `brake`: text, default "BRAKE : DOWN"
     *   - `up`: text, default "GEAR UP : E"
     *   - `down`: text, default "GEAR DOWN : Q"
     *   - `status`: text, default "SELECT A CONTROL, PRESS ENTER, THEN PRESS A KEY"
     *   - `selected`: number, default 0
     *   - `capturing`: yesno, default false
     *   - `selected0`: yesno, default true
     *   - `selected1`: yesno, default false
     *   - `selected2`: yesno, default false
     *   - `selected3`: yesno, default false
     *   - `selected4`: yesno, default false
     *   - `selected5`: yesno, default false
     * Events: `bind-left`, `bind-right`, `bind-throttle`, `bind-brake`, `bind-up`, `bind-down`, `back`, `defaults`
     * Code areas: none
     * Refs: `bind-left`, `bind-right`, `bind-throttle`, `bind-brake`, `bind-up`, `bind-down`, `back`, `defaults`
     */
    'controls-help-screen': {
      props: { left: string | { loc: string } | LocText; right: string | { loc: string } | LocText; throttle: string | { loc: string } | LocText; brake: string | { loc: string } | LocText; up: string | { loc: string } | LocText; down: string | { loc: string } | LocText; status: string | { loc: string } | LocText; selected: number; capturing: boolean; selected0: boolean; selected1: boolean; selected2: boolean; selected3: boolean; selected4: boolean; selected5: boolean };
      areas: never;
      refs: 'bind-left' | 'bind-right' | 'bind-throttle' | 'bind-brake' | 'bind-up' | 'bind-down' | 'back' | 'defaults';
    };
    /**
     * Driving action: a widget, button (ui/docs/driving-action.ui.json)
     *
     * Properties:
     *   - `label`: text, default "PAUSE"
     *   - `primary`: yesno, default false
     * Events: `<id>`
     * Code areas: none
     * Refs: none
     */
    'driving-action': {
      props: { label: string | { loc: string } | LocText; primary: boolean };
      areas: never;
      refs: never;
    };
    /**
     * Driving controls: a view, screen (ui/docs/driving-controls.ui.json)
     *
     * Properties:
     *   - `manual`: yesno, default false
     *   - `touch`: yesno, default true
     *   - `desktop`: yesno, default false
     *   - `keyboardHint`: text, default "UP ACCEL · DOWN BRAKE · LEFT/RIGHT STEER · Q/E SHIFT · SPACE PAUSE"
     * Events: `pause`
     * Code areas: `left`, `right`, `brake`, `throttle`, `gearDown`, `gearUp`
     * Refs: `pause`
     */
    'driving-controls': {
      props: { manual: boolean; touch: boolean; desktop: boolean; keyboardHint: string | { loc: string } | LocText };
      areas: 'left' | 'right' | 'brake' | 'throttle' | 'gearDown' | 'gearUp';
      refs: 'pause';
    };
    /**
     * Driving hold: a widget (ui/docs/driving-hold.ui.json)
     *
     * Properties:
     *   - `label`: text, default "LEFT"
     *   - `held`: yesno, default false
     *   - `direction`: enum none | left | right, default "none"
     * Events: none
     * Code areas: none
     * Refs: none
     */
    'driving-hold': {
      props: { label: string | { loc: string } | LocText; held: boolean; direction: 'none' | 'left' | 'right' };
      areas: never;
      refs: never;
    };
    /**
     * Driving pause: a view, dialog (ui/docs/driving-pause.ui.json)
     *
     * Properties:
     *   - `musicLabel`: text, default "MUSIC 65%"
     *   - `sfxLabel`: text, default "SFX 80%"
     *   - `muteLabel`: text, default "MUTE ALL"
     *   - `motionLabel`: text, default "REDUCED MOTION OFF"
     * Events: `music-down`, `music-up`, `sfx-down`, `sfx-up`, `mute`, `reduced-motion`, `resume`
     * Code areas: none
     * Refs: `music-down`, `music-up`, `sfx-down`, `sfx-up`, `mute`, `reduced-motion`, `resume`
     * Samples (`view render doc:driving-pause --sample …`): `reducedMotion`
     */
    'driving-pause': {
      props: { musicLabel: string | { loc: string } | LocText; sfxLabel: string | { loc: string } | LocText; muteLabel: string | { loc: string } | LocText; motionLabel: string | { loc: string } | LocText };
      areas: never;
      refs: 'music-down' | 'music-up' | 'sfx-down' | 'sfx-up' | 'mute' | 'reduced-motion' | 'resume';
    };
    /**
     * Hill proof: a view, screen (ui/docs/hill-proof.ui.json)
     *
     * Properties: none
     * Events: none
     * Code areas: none
     * Refs: `order`
     */
    'hill-proof': {
      props: {};
      areas: never;
      refs: 'order';
    };
    /**
     * Menu choice: a widget, button (ui/docs/menu-choice.ui.json)
     *
     * Properties:
     *   - `label`: text, default "CHOOSE"
     *   - `selected`: yesno, default false
     * Events: `<id>`
     * Code areas: none
     * Refs: none
     */
    'menu-choice': {
      props: { label: string | { loc: string } | LocText; selected: boolean };
      areas: never;
      refs: never;
    };
    /**
     * Pre race art: a view, screen (ui/docs/pre-race-art.ui.json)
     *
     * Properties:
     *   - `screen`: enum home | options | mode | gears | car, default "home"
     *   - `backgroundImage`: image, default {"guid":"fb5cf2ab-df81-4246-bdd2-afbb8178300a"}
     *   - `logoImage`: image, default {"guid":"bb996565-daa0-5c2e-a839-98aa54e5afc1"}
     *   - `carImage`: image, default {"guid":"ea2af638-351f-5fc8-9336-ea546c30f216"}
     *   - `gearLeftImage`: image, default {"guid":"2fe74eb6-149a-58a2-bc45-71dd8be04c0b"}
     *   - `gearRightImage`: image, default {"guid":"f8c832b0-274e-558e-ab03-f42e31b70f84"}
     *   - `showLogo`: yesno, default true
     *   - `showCar`: yesno, default false
     *   - `showGears`: yesno, default false
     * Events: none
     * Code areas: none
     * Refs: none
     */
    'pre-race-art': {
      props: { screen: 'home' | 'options' | 'mode' | 'gears' | 'car'; backgroundImage: string; logoImage: string; carImage: string; gearLeftImage: string; gearRightImage: string; showLogo: boolean; showCar: boolean; showGears: boolean };
      areas: never;
      refs: never;
    };
    /**
     * Pre-race arcade choice: a widget, button (ui/docs/pre-race-choice.ui.json)
     *
     * Properties:
     *   - `label`: text, default "CHOOSE"
     *   - `selected`: yesno, default false
     *   - `primary`: yesno, default false
     * Events: `<id>`
     * Code areas: none
     * Refs: none
     */
    'pre-race-choice': {
      props: { label: string | { loc: string } | LocText; selected: boolean; primary: boolean };
      areas: never;
      refs: never;
    };
    /**
     * Pre race controls: a view, screen (ui/docs/pre-race-controls.ui.json)
     *
     * Properties:
     *   - `screen`: enum home | options | mode | gears | car, default "home"
     *   - `heading`: text, default ""
     *   - `primaryLabel`: text, default "START"
     *   - `secondaryLabel`: text, default "OPTIONS"
     *   - `detailLabel`: text, default ""
     *   - `availabilityLabel`: text, default ""
     *   - `selectedRow`: number, default 0
     *   - `primarySelected`: yesno, default true
     *   - `secondarySelected`: yesno, default false
     *   - `tertiarySelected`: yesno, default false
     *   - `showHomeLinks`: yesno, default true
     *   - `acceptLabel`: text, default "CONTINUE"
     * Events: `primary`, `secondary`, `tertiary`, `back`, `accept`, `previous`, `next`, `rankings`, `help`
     * Code areas: none
     * Refs: `primary`, `secondary`, `tertiary`, `back`, `accept`, `previous`, `next`, `rankings`, `help`
     */
    'pre-race-controls': {
      props: { screen: 'home' | 'options' | 'mode' | 'gears' | 'car'; heading: string | { loc: string } | LocText; primaryLabel: string | { loc: string } | LocText; secondaryLabel: string | { loc: string } | LocText; detailLabel: string | { loc: string } | LocText; availabilityLabel: string | { loc: string } | LocText; selectedRow: number; primarySelected: boolean; secondarySelected: boolean; tertiarySelected: boolean; showHomeLinks: boolean; acceptLabel: string | { loc: string } | LocText };
      areas: never;
      refs: 'primary' | 'secondary' | 'tertiary' | 'back' | 'accept' | 'previous' | 'next' | 'rankings' | 'help';
    };
    /**
     * Live race HUD: a view (ui/docs/race-hud.ui.json)
     *
     * Properties:
     *   - `time`: text, default "155"
     *   - `score`: text, default "0"
     *   - `lap`: text, default "00:00.00"
     *   - `speed`: text, default "0"
     *   - `gear`: text, default "AUTO · LOW"
     *   - `stage`: text, default "STAGE 1/5"
     *   - `notice`: text, default "READY"
     *   - `bonus`: text, default ""
     *   - `showNotice`: yesno, default true
     *   - `showBonus`: yesno, default false
     *   - `routeTree`: image, default {"guid":"271b8a1d-9c98-55a9-a3ff-897996f69f73"}
     *   - `checkpointLap`: text, default "00 '42 ''36"
     *   - `showCheckpoint`: yesno, default false
     *   - `comboLabel`: text, default "COMBO x1"
     *   - `showCombo`: yesno, default false
     *   - `nearMissLabel`: text, default "NEAR MISS +10,000"
     *   - `showNearMiss`: yesno, default false
     *   - `nearLeft`: yesno, default false
     *   - `nearRight`: yesno, default false
     *   - `slipstreamLabel`: text, default "DRAFT 0%"
     *   - `showDraft`: yesno, default false
     *   - `showBoost`: yesno, default false
     *   - `checkpointBonus`: text, default ""
     *   - `showCheckpointBonus`: yesno, default false
     *   - `timeReward`: yesno, default false
     *   - `urgent`: yesno, default false
     *   - `showRouteChoice`: yesno, default false
     *   - `routeChoiceTitle`: text, default "CHOOSE ROUTE"
     *   - `routeChoiceLeftArt`: image, default {"guid":"0ba64862-8819-5a9c-ba4d-1f88282ae7e4"}
     *   - `routeChoiceRightArt`: image, default {"guid":"50e76be5-d20e-53fc-a064-8715d440a857"}
     *   - `routeChoiceLeftLabel`: text, default "ROUTE 2"
     *   - `routeChoiceRightLabel`: text, default "ROUTE 3"
     *   - `routeChoiceLeftSelected`: yesno, default false
     *   - `routeChoiceRightSelected`: yesno, default false
     *   - `showRival`: yesno, default false
     *   - `rivalLabel`: text, default "RIVAL"
     *   - `rivalGoal`: text, default "PASS BEFORE CHECKPOINT"
     *   - `showCornerEntry`: yesno, default false
     *   - `cornerEntryLabel`: text, default "SHARP LEFT · BRAKE"
     *   - `cornerEntryLeft`: yesno, default true
     *   - `cornerEntryRight`: yesno, default false
     * Events: none
     * Code areas: none
     * Refs: none
     */
    'race-hud': {
      props: { time: string | { loc: string } | LocText; score: string | { loc: string } | LocText; lap: string | { loc: string } | LocText; speed: string | { loc: string } | LocText; gear: string | { loc: string } | LocText; stage: string | { loc: string } | LocText; notice: string | { loc: string } | LocText; bonus: string | { loc: string } | LocText; showNotice: boolean; showBonus: boolean; routeTree: string; checkpointLap: string | { loc: string } | LocText; showCheckpoint: boolean; comboLabel: string | { loc: string } | LocText; showCombo: boolean; nearMissLabel: string | { loc: string } | LocText; showNearMiss: boolean; nearLeft: boolean; nearRight: boolean; slipstreamLabel: string | { loc: string } | LocText; showDraft: boolean; showBoost: boolean; checkpointBonus: string | { loc: string } | LocText; showCheckpointBonus: boolean; timeReward: boolean; urgent: boolean; showRouteChoice: boolean; routeChoiceTitle: string | { loc: string } | LocText; routeChoiceLeftArt: string; routeChoiceRightArt: string; routeChoiceLeftLabel: string | { loc: string } | LocText; routeChoiceRightLabel: string | { loc: string } | LocText; routeChoiceLeftSelected: boolean; routeChoiceRightSelected: boolean; showRival: boolean; rivalLabel: string | { loc: string } | LocText; rivalGoal: string | { loc: string } | LocText; showCornerEntry: boolean; cornerEntryLabel: string | { loc: string } | LocText; cornerEntryLeft: boolean; cornerEntryRight: boolean };
      areas: never;
      refs: never;
    };
    /**
     * Race restart action: a widget, button (ui/docs/race-hud-action.ui.json)
     *
     * Properties:
     *   - `label`: text, default "RACE AGAIN"
     * Events: `<id>`
     * Code areas: none
     * Refs: none
     */
    'race-hud-action': {
      props: { label: string | { loc: string } | LocText };
      areas: never;
      refs: never;
    };
    /**
     * Race results: a view, dialog (ui/docs/race-hud-results.ui.json)
     *
     * Properties:
     *   - `title`: text, default "FINISH!"
     *   - `score`: text, default "148,360,000"
     *   - `summary`: text, default "TIME BONUS 42 S"
     * Events: `restart`, `rankings`, `home`
     * Code areas: none
     * Refs: `restart`, `rankings`, `home`
     */
    'race-hud-results': {
      props: { title: string | { loc: string } | LocText; score: string | { loc: string } | LocText; summary: string | { loc: string } | LocText };
      areas: never;
      refs: 'restart' | 'rankings' | 'home';
    };
    /**
     * Radio controls: a view, screen (ui/docs/radio-controls.ui.json)
     *
     * Properties: none
     * Events: `previous`, `next`, `start`, `back`
     * Code areas: none
     * Refs: `previous`, `next`, `start`, `back`
     */
    'radio-controls': {
      props: {};
      areas: never;
      refs: 'previous' | 'next' | 'start' | 'back';
    };
    /**
     * Radio selection: a view, screen (ui/docs/radio-selection.ui.json)
     *
     * Properties:
     *   - `titleImage`: image, default "textures/radio/soundtrack1"
     *   - `dialImage`: image, default "textures/radio/radio1"
     *   - `handImage`: image, default "textures/radio/hand1"
     * Events: none
     * Code areas: none
     * Refs: none
     */
    'radio-selection': {
      props: { titleImage: string; dialImage: string; handImage: string };
      areas: never;
      refs: never;
    };
    /**
     * Rankings action: a widget, button (ui/docs/rankings-action.ui.json)
     *
     * Properties:
     *   - `label`: text, default "CONTINUE"
     * Events: `<id>`
     * Code areas: none
     * Refs: none
     */
    'rankings-action': {
      props: { label: string | { loc: string } | LocText };
      areas: never;
      refs: never;
    };
    /**
     * Rankings backdrop: a view, screen (ui/docs/rankings-backdrop.ui.json)
     *
     * Properties: none
     * Events: none
     * Code areas: none
     * Refs: none
     */
    'rankings-backdrop': {
      props: {};
      areas: never;
      refs: never;
    };
    /**
     * Rankings row: a widget (ui/docs/rankings-row.ui.json)
     *
     * Properties:
     *   - `rank`: text, default ""
     *   - `score`: text, default ""
     *   - `name`: text, default ""
     *   - `time`: text, default ""
     * Events: none
     * Code areas: none
     * Refs: none
     */
    'rankings-row': {
      props: { rank: string | { loc: string } | LocText; score: string | { loc: string } | LocText; name: string | { loc: string } | LocText; time: string | { loc: string } | LocText };
      areas: never;
      refs: never;
    };
    /**
     * Rankings screen: a view, screen (ui/docs/rankings-screen.ui.json)
     *
     * Properties:
     *   - `subtitle`: text, default "ORIGINAL / NORMAL / MEDIUM"
     *   - `draft`: text, default "INITIALS ___  LETTER A"
     *   - `status`: text, default ""
     *   - `countdown`: text, default "28"
     *   - `entry`: yesno, default false
     *   - `rows`: list of rankings-row
     * Events: `previous-letter`, `next-letter`, `add-letter`, `erase`, `confirm`, `next-mode`, `next-difficulty`, `next-traffic`, `close`
     * Code areas: none
     * Refs: `previous-letter`, `next-letter`, `add-letter`, `erase`, `confirm`, `next-mode`, `next-difficulty`, `next-traffic`, `close`
     */
    'rankings-screen': {
      props: { subtitle: string | { loc: string } | LocText; draft: string | { loc: string } | LocText; status: string | { loc: string } | LocText; countdown: string | { loc: string } | LocText; entry: boolean; rows: readonly { key: string; rank?: string | { loc: string } | LocText; score?: string | { loc: string } | LocText; name?: string | { loc: string } | LocText; time?: string | { loc: string } | LocText }[] };
      areas: never;
      refs: 'previous-letter' | 'next-letter' | 'add-letter' | 'erase' | 'confirm' | 'next-mode' | 'next-difficulty' | 'next-traffic' | 'close';
    };
  }
}
