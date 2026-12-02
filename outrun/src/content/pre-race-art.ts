// Original foreground menu art from upstream 6882721c99bc79365f815f68d389bf5078129e68.
// The shared scenery is newly authored for the unified menu presentation.
// Texture canvases remain untrimmed; UI owns all layout and hit targets.
export const PRE_RACE_FONT='fonts/DisposableDroid';
export const MENU_BACKGROUND='textures/menus/shared/background';
export const PRE_RACE_SOURCE_CANVAS=[921,691] as const;
export const MAIN_MENU_ART={
  background:MENU_BACKGROUND,
  logos:["textures/menus/main/logo1", "textures/menus/main/logo2", "textures/menus/main/logo3", "textures/menus/main/logo4", "textures/menus/main/logo5", "textures/menus/main/logo6"],
  selector:'textures/menus/main/selector',
} as const;
export const GEAR_ART={
  automaticSelected:'textures/menus/gears/gear1',automaticIdle:'textures/menus/gears/gear2',
  manualSelected:'textures/menus/gears/gear3',manualIdle:'textures/menus/gears/gear4',
} as const;
export const CAR_MENU_ART={
  background:MENU_BACKGROUND,garage:'textures/menus/car/garage',shadow:'textures/menus/car/shadow',
} as const;
export const OPTIONS_ART={background:MENU_BACKGROUND,panel:'textures/menus/options/panel'} as const;
export const CAR_PREVIEW_KEYS=[
  [
    "textures/menus/car/ferrari1/c121",
    "textures/menus/car/ferrari1/c122",
    "textures/menus/car/ferrari1/c123",
    "textures/menus/car/ferrari1/c124",
    "textures/menus/car/ferrari1/c125",
    "textures/menus/car/ferrari1/c126",
    "textures/menus/car/ferrari1/c127",
    "textures/menus/car/ferrari1/c128"
  ],
  [
    "textures/menus/car/ferrari2/c121",
    "textures/menus/car/ferrari2/c122",
    "textures/menus/car/ferrari2/c123",
    "textures/menus/car/ferrari2/c124",
    "textures/menus/car/ferrari2/c125",
    "textures/menus/car/ferrari2/c126",
    "textures/menus/car/ferrari2/c127",
    "textures/menus/car/ferrari2/c128"
  ],
  [
    "textures/menus/car/ferrari3/c121",
    "textures/menus/car/ferrari3/c122",
    "textures/menus/car/ferrari3/c123",
    "textures/menus/car/ferrari3/c124",
    "textures/menus/car/ferrari3/c125",
    "textures/menus/car/ferrari3/c126",
    "textures/menus/car/ferrari3/c127",
    "textures/menus/car/ferrari3/c128"
  ],
  [
    "textures/menus/car/ferrari4/c121",
    "textures/menus/car/ferrari4/c122",
    "textures/menus/car/ferrari4/c123",
    "textures/menus/car/ferrari4/c124",
    "textures/menus/car/ferrari4/c125",
    "textures/menus/car/ferrari4/c126",
    "textures/menus/car/ferrari4/c127",
    "textures/menus/car/ferrari4/c128"
  ],
  [
    "textures/menus/car/ferrari5/c121",
    "textures/menus/car/ferrari5/c122",
    "textures/menus/car/ferrari5/c123",
    "textures/menus/car/ferrari5/c124",
    "textures/menus/car/ferrari5/c125",
    "textures/menus/car/ferrari5/c126",
    "textures/menus/car/ferrari5/c127",
    "textures/menus/car/ferrari5/c128"
  ],
  [
    "textures/menus/car/ferrari6/c121",
    "textures/menus/car/ferrari6/c122",
    "textures/menus/car/ferrari6/c123",
    "textures/menus/car/ferrari6/c124",
    "textures/menus/car/ferrari6/c125",
    "textures/menus/car/ferrari6/c126",
    "textures/menus/car/ferrari6/c127",
    "textures/menus/car/ferrari6/c128"
  ],
  [
    "textures/menus/car/ferrari7/c121",
    "textures/menus/car/ferrari7/c122",
    "textures/menus/car/ferrari7/c123",
    "textures/menus/car/ferrari7/c124",
    "textures/menus/car/ferrari7/c125",
    "textures/menus/car/ferrari7/c126",
    "textures/menus/car/ferrari7/c127",
    "textures/menus/car/ferrari7/c128"
  ],
  [
    "textures/menus/car/ferrari8/c121",
    "textures/menus/car/ferrari8/c122",
    "textures/menus/car/ferrari8/c123",
    "textures/menus/car/ferrari8/c124",
    "textures/menus/car/ferrari8/c125",
    "textures/menus/car/ferrari8/c126",
    "textures/menus/car/ferrari8/c127",
    "textures/menus/car/ferrari8/c128"
  ],
  [
    "textures/menus/car/ferrari9/c121",
    "textures/menus/car/ferrari9/c122",
    "textures/menus/car/ferrari9/c123",
    "textures/menus/car/ferrari9/c124",
    "textures/menus/car/ferrari9/c125",
    "textures/menus/car/ferrari9/c126",
    "textures/menus/car/ferrari9/c127",
    "textures/menus/car/ferrari9/c128"
  ],
  [
    "textures/menus/car/ferrari10/c121",
    "textures/menus/car/ferrari10/c122",
    "textures/menus/car/ferrari10/c123",
    "textures/menus/car/ferrari10/c124",
    "textures/menus/car/ferrari10/c125",
    "textures/menus/car/ferrari10/c126",
    "textures/menus/car/ferrari10/c127",
    "textures/menus/car/ferrari10/c128"
  ],
  [
    "textures/menus/car/ferrari11/c121",
    "textures/menus/car/ferrari11/c122",
    "textures/menus/car/ferrari11/c123",
    "textures/menus/car/ferrari11/c124",
    "textures/menus/car/ferrari11/c125",
    "textures/menus/car/ferrari11/c126",
    "textures/menus/car/ferrari11/c127",
    "textures/menus/car/ferrari11/c128"
  ],
  [
    "textures/menus/car/ferrari12/c121",
    "textures/menus/car/ferrari12/c122",
    "textures/menus/car/ferrari12/c123",
    "textures/menus/car/ferrari12/c124",
    "textures/menus/car/ferrari12/c125",
    "textures/menus/car/ferrari12/c126",
    "textures/menus/car/ferrari12/c127",
    "textures/menus/car/ferrari12/c128"
  ],
  [
    "textures/menus/car/ferrari13/c121",
    "textures/menus/car/ferrari13/c122",
    "textures/menus/car/ferrari13/c123",
    "textures/menus/car/ferrari13/c124",
    "textures/menus/car/ferrari13/c125",
    "textures/menus/car/ferrari13/c126",
    "textures/menus/car/ferrari13/c127",
    "textures/menus/car/ferrari13/c128"
  ],
  [
    "textures/menus/car/ferrari14/c121",
    "textures/menus/car/ferrari14/c122",
    "textures/menus/car/ferrari14/c123",
    "textures/menus/car/ferrari14/c124",
    "textures/menus/car/ferrari14/c125",
    "textures/menus/car/ferrari14/c126",
    "textures/menus/car/ferrari14/c127",
    "textures/menus/car/ferrari14/c128"
  ]
] as const;
export const CAR_PREVIEW_FRAME_SECONDS=0.1;
export const MENU_LOGO_FRAME_SECONDS=11/60;
export const PRE_RACE_ART_SIZES={
  background:[320,224],logo:[176,88],selector:[600,457],gear:[161,188],
  carPreview:[171,46],garage:[320,350],shadow:[106,14],
  optionsBackground:[921,691],optionsPanel:[1280,1124],
} as const;
