# **Open-source presentation studio**

Kofa Deck

*Product requirements, creative direction, design system and technical architecture — v0.1*

Based on your workshop decisions, we should build a **professional, agentic, motion-first presentation editor with local-first foundations and an open ecosystem.**

The product should have the creative sophistication of Pitch, the precision of Figma, the presentation quality of Keynote and the infrastructure freedom of open-source software.

One important distinction from your decisions is that **AI is not the product itself. The creative workspace is the product, and AI is an intelligent collaborator within it.**

# **Part I — Product direction**

## **1. Product vision**

**Vision:** Make exceptional visual storytelling accessible to everyone, without compromising creative freedom, privacy or ownership.

**Mission:** Build an open-source presentation platform where people and AI work together to transform ideas into compelling visual experiences.

**Positioning:** A professional creative instrument that is powerful enough for designers, intuitive enough for beginners and extensible enough for developers.

**Exceptional design**

Professional-quality compositions, typography and creative tools.

**Cinematic motion**

Meaningful animations, continuity and expressive storytelling.

**Agentic intelligence**

AI that understands and operates within the creative workspace.

**Complete ownership**

Offline editing, portable documents and independent hosting.

**Open ecosystem**

Extensible components, themes, plugins, APIs and SDKs.

**Accessible creativity**

Powerful tools without an overwhelming learning curve.

## **2. Target audience**

You selected all six audience categories. That makes sense for the long-term ecosystem, but I would distinguish launch audiences from expansion audiences so that we don't dilute the initial experience.

| Audience                       | Primary use case                                    | Priority |
| ------------------------------ | --------------------------------------------------- | -------- |
| Startup founders               | Investor decks, proposals and product pitches       | P0       |
| Designers and creative teams   | Creative direction, storytelling and presentations  | P0       |
| Business professionals         | Reports, strategies and client presentations        | P0       |
| Developers and OSS communities | Technical talks, demos and conference presentations | P1       |
| Educators and students         | Lectures, assignments and learning materials        | P1       |
| General consumers              | Personal and everyday presentations                 | P2       |

This prioritization is my proposed interpretation of your broad audience selection, not a restriction on who can use the product.

## **3. Product principles**

These should become non-negotiable requirements for every feature.

- **Canvas first:** Application chrome should never compete with the user's content.
- **Beautiful by default:** Beginners should produce visually compelling slides without extensive design knowledge.
- **Freedom without complexity:** Intelligent layouts should assist users, not restrict them.
- **AI with agency:** AI understands the document, executes meaningful tasks and explains its changes.
- **Motion with meaning:** Animations should communicate relationships, hierarchy and progression.
- **Local by default:** Editing should not depend on server availability.
- **Open by design:** Users own their documents, infrastructure and model choices.
- **Progressive complexity:** Advanced controls appear when needed, rather than overwhelming every user.

## **4. Competitive differentiation**

| Capability                  | Pitch             | Canva             | Gamma             | Our target   |
| --------------------------- | ----------------- | ----------------- | ----------------- | ------------ |
| Professional editing        | Strong            | Strong            | Guided            | Professional |
| Intelligent layouts         | Yes               | Yes               | Core feature      | Hybrid       |
| Cinematic animations        | Yes               | Yes               | Limited emphasis  | Core feature |
| Agentic document editing    | AI-assisted       | AI-assisted       | AI-centric        | Core feature |
| Local-first architecture    | —                 | —                 | —                 | Yes          |
| Self-hosting                | —                 | —                 | —                 | Yes          |
| Local AI                    | —                 | —                 | —                 | Yes          |
| BYOK                        | Not our benchmark | Not our benchmark | Not our benchmark | Yes          |
| Open document specification | —                 | —                 | —                 | Yes          |
| Developer extensibility     | Varies            | Varies            | Varies            | Core feature |

This is a directional positioning matrix, not an exhaustive or independently verified audit of competitors' current capabilities.

The combination of these capabilities, rather than any individual feature, should be our competitive advantage.

# **Part II — Product requirements document (PRD)**

## **5. Product ecosystem**

The product will have five major experiences, unified by the same presentation engine and design language.

[Arcade Labs — Startup Design Studio — Los Angeles](https://images.openai.com/static-rsc-4/t6I5LA13wGeISH7-u6EsBE5vqc-UNTwGW4flKEFDZj58wlgmCO-xhmXMWNXsUVgq39JYlpxg73OdHWAS7VUVmCYr2DwOSZdlasJDMpziOutTEtZQsPsKyHTXJVGKYhz6pf5QPs6plBHFfrxsVAXmBVfTMh8W1tom4qi8S72qrM4?purpose=inline)

**Workspace**

Manage presentations, folders, shared projects, templates, brand kits, recent files and locally stored documents.

[Frontify Branded Motion toolkit | Mindsparkle Mag](https://images.openai.com/static-rsc-4/wFJcpiVzSkt45KnON8B9sxnhWZ1AWJBG5_stTVX5Z81Pw7kk-JimGtrnrHNN3Z5_wGrIOY1EbohUUv-eZ5y1uUaTjnfAZojqW02RcXsJhj8XxiuQmTlDN8reobs8uQsHgKRtKPnIccCd5ilNJGroEw6Cj06pvOrz7hIxpDwJOHQ?purpose=inline)

**Storyboard**

Organize the narrative, reorder slides, manage sections, review visual consistency and perform bulk operations.

[Design Editor Text Tool Panel Components by Yasir Ekinci on Dribbble](https://images.openai.com/static-rsc-4/jSEJFEeRBE76AdK4Fk7GYgyJTbbv4x6Ot7DJ8dHYyrpVgKekDMrKbhSujzOsjaTS9Zh4a4NzLgKlagKADgaLRsmdwZ-RkJqmSKLiFkugGGr2sllt_1SO-YcLrNaQ-mpgIV8JqfuBDQWozjwkHVPCjaT8xwc_HqW4TNeQU9zjIv0?purpose=inline)

**Canvas**

Precision editing, intelligent layouts, rich typography, assets, contextual properties and agentic AI assistance.

[Welcome to Slides](https://images.openai.com/static-rsc-4/wAMX218NjgprhJ9B2D6t_p8uyyP4OLYzPGevpBN2afP4lg_65mcEfWCgBxq70gYNwW2XHa79qyF0CHGc6H64oIKUgJY1vpoUtAlFGDTfWio1yJT-JPJZIK5k4Sqk_ExsM0w16D2wDLFk9gRI3fqtchDWdPDb1PeB90HMNc1_yb8?purpose=inline)

**Focus**

An immersive, distraction-free editing experience with minimal chrome and context-sensitive floating tools.

[在 Mac 上用 Keynote 讲演在单独的显示器上播放演示文稿 - 官方 Apple 支持 (中国)](https://images.openai.com/static-rsc-4/rar8gDwWEBkGeKUu-JQ1Chcgh8N8cdn4IEab57dVrApvgLHmkuiHZRgj_JiUSJnIfu62Qjbg2Fnu-yi_gviQaTQafz9-q6TmGZdHNSHgJS7lPVXYt-xgIYU-J61jg3kRo3TXgs_3iyGAmZxyv0Hwl_bw0dyx_R-vQN1ygYPDs5Y?purpose=inline)

**Stage**

Cinematic presentation playback, rehearsal, speaker notes, presenter displays and remote controls.

Stage is not one of your three prioritized editing modes, but it is essential to delivering your chosen first-release priority of motion and presentation quality.

## **6. Functional requirements**

Priority definitions: P0 is required for the first public release, P1 is a subsequent enhancement, and P2 is a longer-term ecosystem feature.

### **FR-01 — Workspace management**

| Requirement                                        | Priority |
| -------------------------------------------------- | -------- |
| Create, rename, duplicate and delete presentations | P0       |
| Local workspace without registration               | P0       |
| Folders and collections                            | P0       |
| Search and recent presentations                    | P0       |
| Presentation previews                              | P0       |
| Cloud synchronization                              | P0       |
| Shared workspaces                                  | P1       |
| Team permissions                                   | P1       |
| Presentation analytics                             | P2       |

### **FR-02 — Creative editor**

| Requirement                                  | Priority |
| -------------------------------------------- | -------- |
| Drag, resize, rotate and reposition elements | P0       |
| Multi-selection and marquee selection        | P0       |
| Smart snapping and alignment guides          | P0       |
| Layers, grouping and locking                 | P0       |
| Rich-text editing                            | P0       |
| Images, shapes and SVG elements              | P0       |
| Gradients, fills, borders and shadows        | P0       |
| Undo and redo                                | P0       |
| Copy and paste                               | P0       |
| Zoom, pan and fit-to-view                    | P0       |
| Keyboard shortcuts                           | P0       |
| Charts and diagrams                          | P0       |
| Video and audio elements                     | P1       |
| Advanced image manipulation                  | P1       |
| Reusable design components                   | P1       |
| Custom vector paths                          | P2       |

### **FR-03 — Layout engine**

The editor should support two distinct presentation formats.

**Fixed-ratio slides**

16:9, 4:3, portrait and custom sizes. Absolute creative control.

**Responsive presentations**

Adaptive layouts for web viewing, mobile devices and scrollable storytelling.

Both formats share element primitives, themes and content models, but their layout semantics differ.

The layout engine needs to support absolute positioning, horizontal and vertical stacks, grids, padding, gaps, constraints, responsive breakpoints, minimum and maximum dimensions, aspect ratios and content-driven sizing.

A user should also be able to detach an element from an intelligent layout and position it freely.

### **FR-04 — Motion and presentation engine**

This is our highest-priority signature capability.

| Feature                              | Priority |
| ------------------------------------ | -------- |
| Slide transitions                    | P0       |
| Element entrance and exit animations | P0       |
| Cross-slide continuity               | P0       |
| Staggered animations                 | P0       |
| Custom durations, delays and easing  | P0       |
| Click-triggered animations           | P0       |
| Simultaneous and sequential playback | P0       |
| Animation previews                   | P0       |
| Timeline scrubbing                   | P0       |
| Advanced keyframe editing            | P1       |
| Motion paths                         | P1       |
| Scroll-driven animation              | P1       |
| Audio-synchronized animations        | P2       |

The presentation player must support fullscreen playback, speaker notes, elapsed time, next-slide preview, keyboard navigation, audience and presenter displays, and mobile remote control.

### **FR-05 — Agentic AI workspace**

The agent should understand the complete presentation, selected slide, selected elements, design system, surrounding narrative and user preferences.

Example instructions users should be able to give it:

> Make slides 4–8 visually consistent, reduce their text density, turn the statistics into charts and add suitable transitions.

> Generate three alternative designs for this slide without changing its content.

> Convert this proposal into a professional 12-slide investor presentation using our existing brand kit.

> Review my entire presentation for readability, narrative consistency and visual hierarchy.

Every resulting operation should be inspectable and undoable.

#### AI-created custom slide elements

During the AI phase, users should be able to add a purpose-built interactive
element to a slide by choosing a curated starting point or describing what they
want. Examples include puzzles, carousels, sound experiences and mini-games.
The agent should show its progress, add the result as an editable slide element,
and provide a contextual design panel. Users can refine it with those controls
or ask the agent for changes. Build these elements from supported, validated
primitives rather than executing arbitrary generated code from a presentation.
All generated changes must remain inspectable and undoable.

Working label: **Studio Blocks**. Other candidates are **Custom Elements**
(clearest) and **Kofa Creations** (most brandable); choose the final product name
before implementing the AI feature.
Reference for the interaction model: [Create anything with Pitch](https://help.pitch.com/en/articles/16987482-create-anything-with-pitch).

### **FR-06 — Collaboration and sharing**

P0 includes cloud synchronization, read-only presentation links and basic sharing. Real-time multiplayer architecture should exist from the beginning, with the full collaborative editing experience, comments, version history and granular permissions developed in P1.

### **FR-07 — Platform availability**

| Platform           | Initial scope                                     |
| ------------------ | ------------------------------------------------- |
| Web                | Complete editor and workspace                     |
| Offline PWA        | Full local creation, editing and playback         |
| Desktop            | Full editor, filesystem access and local AI       |
| Mobile companion   | Viewing, presenting, remote control and notes     |
| Docker self-hosted | Independent deployment with BYOK and local models |

I am including Docker self-hosting in the initial release requirements even though it was not selected in your platform question. It is necessary to support your chosen commercial model of free self-hosting with an optional paid managed cloud.

I would not attempt to build a complete phone-sized precision editor initially.

# **Part III — Design system**

## **7. Creative direction: The Quiet Creative Instrument**

Your selected combination of Editorial Studio, Creative Instrument and Quiet Intelligence is a particularly suitable direction for this application.

[Laura Jouan — Branding and Website Development, Paris & London](https://images.openai.com/static-rsc-4/-kyVIjpfdxmUIepuxyMDDak3VYYw12JsRfCQ0lTWFG2ic8_y4mwVaOhFWGtOhODKe3TX5za_Mhw4ezhbANXDWzcflUpjkVHGwTgLIA6vSPbsCNlup1R2ObFJLF6VF_OJuuaexhBMH0LGCFgp9I51uxCb1MDZ7bJvnQNDfTW0sYE?purpose=inline)

[Graphite (FOSS 2D editor with geometry nodes equivalent) year in review and preview of 2025 - Page 3 - Blender and CG Discussions - Blender Artists Community](https://images.openai.com/static-rsc-4/HMCDDpYcdqUnlNhCITNdZLwkxDDjOOkrPgv1J01ItuP5lHPGLAsdox5DfOyZMVoz3EPt-w3Q9g6ixq0N7wre0seW3tMV2NRRippgP_ePNcKo7JP7YF2juICxFoM6wR8uy3JZX75LnOcPAN0DJ6S2fQsuGAXTsiw02KHzBsUQrwA?purpose=inline)

[Browse thousands of Floating Text images for design inspiration | Dribbble](https://images.openai.com/static-rsc-4/I0V8F0wTcVLZH37mT8OhNMb8hjszPMPGdxjlHZa5qJR_uJgZOPzVyewElmPAv7lziTT4ik7lSoLxysNRX4DxobL3XheaIAGcq1SBDVlsKxVx5KRTCrgyLmqovHhy5ULy-hx4C2meYV3mleoBBZ62GrvRw-njGmjGco-Q4nS6t8M?purpose=inline)

17

The product's visual personality should be calm, refined, intelligent, expressive when appropriate and precise.

It should feel like a professional creative instrument rather than an administrative dashboard.

### **What we should avoid**

Generic dashboard card grids, excessive rounded rectangles, unnecessary gradients, oversized navigation, permanent AI chatbars, excessive glassmorphism, decorative shadows and animations that delay ordinary editing actions.

Shadcn can provide accessible primitives, but its default appearance should not define the product's identity.

## **8. Adaptive colour system**

Instead of choosing a permanent purple or blue accent, we should build a neutral application shell with adaptive accents.

The accent can come from the user's preferences, presentation theme or workspace brand kit. The application must maintain readable contrast independently of slide colours.

**Adaptive colour playground**

LightDark

Creative workspace

Present

# **Make ideas visible.**

Create something extraordinary.

Choose an accent colour

This interactive preview demonstrates the proposed adaptive shell. Production colours will require automated accessibility checks.

### **Foundational colour tokens**

| Token            | Light         | Dark          |
| ---------------- | ------------- | ------------- |
| Background       | #F6F5F1       | #18191B       |
| Surface          | #FFFFFF       | #212225       |
| Elevated surface | #FFFFFF       | #292A2E       |
| Canvas workspace | #ECEBE7       | #151618       |
| Primary text     | #202124       | #F1F1F2       |
| Secondary text   | #656563       | #A5A6AB       |
| Border           | #E2E0DB       | #343538       |
| Accent           | Adaptive      | Adaptive      |
| Selection        | Adaptive tint | Adaptive tint |

We should use OKLCH for derived colour scales and calculate foreground colours according to contrast requirements. Colours should have semantic roles rather than being referenced directly throughout components.

## **9. Typography**

Application typography and presentation typography must remain separate systems.

APPLICATION TYPOGRAPHY — PROPOSED

# **Clarity in every detail.**

Geist Sans — navigation, controls, labels and workspace content.

Geist Mono — dimensions, coordinates, technical values and developer tools.

PRESENTATION TYPOGRAPHY

Proposed presentation font collection:

| Category     | Fonts to evaluate                      |
| ------------ | -------------------------------------- |
| Editorial    | Fraunces, Playfair Display, Newsreader |
| Professional | Inter, Manrope, DM Sans                |
| Modern       | Space Grotesk, Outfit, Sora            |
| Technical    | IBM Plex Mono, Geist Mono              |
| Expressive   | Syne, Bricolage Grotesque              |
| Humanist     | Source Sans 3, Lato                    |

Fonts should be available locally when permitted by their licences. We must retain font metadata, fallback behaviour and embedding permissions for exported documents.

## **10. Component design language**

The application should maintain a compact, intentional component system.

| Design property       | Proposed specification                 |
| --------------------- | -------------------------------------- |
| Base spacing unit     | 4 px                                   |
| Compact controls      | 28 px                                  |
| Standard controls     | 36 px                                  |
| Touch controls        | 44–48 px                               |
| Small radius          | 4 px                                   |
| Standard radius       | 6–8 px                                 |
| Floating panel radius | 10–12 px                               |
| Icons                 | Lucide with custom creative-tool icons |
| Icon sizes            | 14, 16, 20 and 24 px                   |
| Shadows               | Subtle elevation, not decoration       |
| Borders               | Thin, neutral and consistent           |

### **Essential custom components**

The design system should include creative-specific components such as floating toolbars, colour pickers, typography controls, layer trees, asset browsers, theme selectors, animation previews, numeric scrubbing inputs, slide thumbnails, alignment controls, property inspectors, command menus and AI change-review panels.

These deserve the same level of design attention as conventional buttons and dialogs.

## **11. Adaptive editor layout**

Instead of separate hard-coded layouts for each mode, we should introduce a workspace layout system.

StoryboardCanvasFocus

Interactive conceptual prototype. Switch between the three prioritized modes to explore the adaptive workspace.

Users should be able to collapse, resize, pin and restore panels. Panel arrangements and preferences should persist locally.

## **12. Motion design system**

We should define three motion personalities instead of applying the same animation style everywhere.

| Personality | Context                             | Behaviour                                |
| ----------- | ----------------------------------- | ---------------------------------------- |
| Precise     | Editing controls, selections        | Immediate, understated                   |
| Fluid       | Panels, navigation, reordering      | Natural springs and smooth interpolation |
| Cinematic   | Presentations and creative previews | Expressive choreography                  |

### **Motion tokens**

```
:root {
  --motion-instant: 80ms;
  --motion-fast: 120ms;
  --motion-standard: 180ms;
  --motion-layout: 280ms;
  --motion-expressive: 420ms;
  --motion-cinematic: 700ms;

  --ease-standard: cubic-bezier(0.2, 0, 0, 1);
  --ease-enter: cubic-bezier(0.16, 1, 0.3, 1);
  --ease-exit: cubic-bezier(0.4, 0, 1, 1);
}
```

Dragging, typing and selection should always prioritize responsiveness. Expressive motion should be reserved for interactions where it improves comprehension or creativity.

Reduced-motion support must be built into both the application and the presentation player.

# **Part IV — Technical architecture**

## **13. Architecture principles**

We should adopt a modular architecture with a functional, platform-independent core.

The most important rule is that **the presentation engine must not know whether it is running inside Cloudflare, a browser, a desktop application or a self-hosted server.**

Cloudflare is our preferred managed infrastructure, not a mandatory runtime dependency for the entire product.

**Web / PWA**

React

**Desktop**

Tauri

**Mobile**

Expo

**Application layer**

Workspace · Editor · Storyboard · AI · Stage

### **Platform-independent creative engine**

Document

Geometry

Layout

Renderer

Commands

Motion

Collaboration

Assets

Validation

**Platform adapters**

Persistence · Storage · Network · AI · Export · Jobs

**Cloudflare**

Workers · D1 · R2 · Durable Objects · Workers AI

**Independent runtime**

Node/Bun · SQLite · Filesystem · Ollama · BYOK

## **14. Proposed technology stack**

| Layer               | Technology                          | Status             |
| ------------------- | ----------------------------------- | ------------------ |
| Language            | TypeScript                          | Recommended        |
| Monorepo            | pnpm + Turborepo                    | Recommended        |
| Web                 | TanStack Start                      | Recommended        |
| Backend             | Hono                                | Recommended        |
| Desktop             | Tauri v2                            | Recommended        |
| Mobile              | Expo + React Native                 | Recommended        |
| Styling             | Tailwind CSS v4                     | Recommended        |
| UI primitives       | Radix / Shadcn                      | Recommended        |
| UI motion           | Motion                              | Recommended        |
| Rich text           | Tiptap / ProseMirror                | Prototype required |
| Rendering           | DOM + SVG hybrid                    | Prototype required |
| Transform controls  | Moveable or custom                  | Evaluate           |
| Vector utilities    | SVG.js                              | Evaluate           |
| Layout              | Custom constraints + browser layout | Prototype required |
| Editor state        | Zustand                             | Recommended        |
| Collaborative state | Yjs                                 | Prototype required |
| Client persistence  | IndexedDB + OPFS                    | Recommended        |
| Database            | D1 / SQLite                         | Recommended        |
| ORM                 | Drizzle                             | Recommended        |
| Authentication      | Better Auth                         | Recommended        |
| Server state        | TanStack Query                      | Recommended        |
| AI                  | Vercel AI SDK + provider adapters   | Recommended        |
| Validation          | Zod                                 | Recommended        |
| Export              | PptxGenJS + browser rendering       | Prototype required |
| Testing             | Vitest + Playwright                 | Recommended        |
| Documentation       | Fumadocs                            | Recommended        |

Tauri allows us to reuse the web interface in native desktop applications through the operating system's webview. PptxGenJS also supports browser-side presentation generation, which makes offline editable PowerPoint export feasible, although fidelity requires testing.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://v2.tauri.app\&sz=32)

Tauri+1



## **15. Repository structure**

```
studio/
├── apps/
│   ├── web/
│   ├── desktop/
│   ├── mobile/
│   ├── cloud/
│   ├── self-hosted/
│   └── docs/
│
├── packages/
│   ├── core/
│   ├── schema/
│   ├── geometry/
│   ├── commands/
│   ├── editor/
│   ├── renderer/
│   ├── layout/
│   ├── rich-text/
│   ├── motion/
│   ├── player/
│   ├── collaboration/
│   ├── persistence/
│   ├── assets/
│   ├── themes/
│   ├── templates/
│   ├── design-system/
│   ├── ai/
│   ├── ai-providers/
│   ├── platform/
│   ├── api/
│   ├── database/
│   ├── auth/
│   ├── export/
│   ├── import/
│   ├── sdk/
│   └── test-fixtures/
│
├── infrastructure/
│   ├── cloudflare/
│   └── docker/
│
├── docs/
│   ├── research/
│   ├── product/
│   ├── design/
│   ├── engineering/
│   └── adr/
│
├── pnpm-workspace.yaml
├── turbo.json
└── package.json
```

This represents intended architectural boundaries. We do not need to create every package on day one. Closely related modules can remain together until there is a genuine reason to separate them.

## **16. Presentation document specification**

The document model is the foundation of the entire product.

It needs to represent fixed and responsive presentations, semantic content, editable elements, themes, animations, assets and future extensions.

```
interface PresentationDocument {
  id: string;
  schemaVersion: number;
  title: string;
  description?: string;

  format: PresentationFormat;

  theme: PresentationTheme;
  sections: Section[];
  slides: Slide[];

  assets: Record<string, Asset>;
  components: Record<string, ComponentDefinition>;

  metadata: DocumentMetadata;
  extensions?: Record<string, unknown>;
}

type PresentationFormat =
  | {
      type: "fixed";
      width: number;
      height: number;
    }
  | {
      type: "responsive";
      breakpoints: Breakpoint[];
    };
```

Slides should contain a nested scene graph rather than only a flat collection of positioned objects.

```
interface Slide {
  id: string;
  sectionId?: string;

  title?: string;
  background: Background;

  root: SceneNode;

  transition?: SlideTransition;
  timeline: AnimationTimeline;

  speakerNotes: RichTextDocument;
  accessibility?: AccessibilityMetadata;
}
```

### **Scene graph**

- **Slide root**

  Canvas dimensions and background

  **Layout group**

  Heading

  Description

  Image

  **Decorative group**

  Vector shape

  Chart

Each node requires a stable identifier, type, transform, visual style, constraints and optional continuity identifier.

```
interface BaseNode {
  id: string;
  name: string;

  continuityId?: string;
  visible: boolean;
  locked: boolean;

  transform: Transform;
  constraints?: LayoutConstraints;
  style: NodeStyle;
}

type SceneNode =
  | TextNode
  | ImageNode
  | ShapeNode
  | GroupNode
  | FrameNode
  | ChartNode
  | TableNode
  | VideoNode
  | AudioNode
  | ComponentInstanceNode;
```

Use discriminated unions for node types. A text node should have text-specific properties rather than sharing a generic unvalidated content object with a chart or video node.

For the first implementation, I would use CSS pixels as the logical coordinate unit and a default slide size of 1920 × 1080. The editor scales the scene to fit its viewport.

## **17. Rendering engine**

I still recommend a DOM-first hybrid approach, subject to our performance and export prototypes.

Conceptual responsibilities, not literal global stacking layers. All scene nodes must preserve document-defined stacking order.

The renderer must be reusable in the editor, presentation player, thumbnails, export pipeline and embedded presentations.

Editor-specific features such as selection handles should be implemented separately from the actual presentation renderer.

This prevents the editing and playback experiences from gradually producing different visual results.

### **Performance strategy**

Use viewport virtualization for slide thumbnails, lazy asset decoding, cached geometry calculations, selective state subscriptions, requestAnimationFrame for pointer interactions, deferred persistence and CSS transforms during dragging.

Do not commit a complete collaborative document update on every pointer movement. Maintain transient interaction state and commit meaningful changes at appropriate intervals or when the interaction completes.

## **18. Command architecture**

Every meaningful document modification must go through a shared command layer.

```
interface Command<TPayload = unknown> {
  type: string;
  payload: TPayload;
  source: "user" | "ai" | "plugin" | "system";
  transactionId?: string;
}

interface CommandResult {
  success: boolean;
  affectedNodeIds: string[];
  diagnostics: Diagnostic[];
}
```

User

AI agent

Plugin

SDK

Command dispatcher

Schema · Permissions · Validation

Document transaction

Undo / redo

Persistence

Collaboration

The command system must validate operations, enforce applicable permissions, group related modifications into transactions and integrate with collaborative undo management.

For example:

```
editor.execute({
  type: "node.transform",
  source: "user",
  payload: {
    nodeId: "heading-01",
    position: { x: 120, y: 240 },
  },
});
```

The AI should invoke the same operations as the editor, not maintain a separate mechanism for modifying presentation data.

## **19. Motion engine architecture**

Presentation animations should be described as serializable data rather than embedded React animations or arbitrary JavaScript.

```
interface AnimationTrack {
  id: string;
  targetNodeId: string;

  property: AnimatableProperty;
  keyframes: Keyframe[];

  duration: number;
  delay: number;
  easing: Easing;

  trigger: AnimationTrigger;
}

interface Keyframe {
  offset: number;
  value: AnimatableValue;
}

type AnimationTrigger =
  | { type: "on-enter" }
  | { type: "on-click"; sequence: number }
  | { type: "with-previous" }
  | { type: "after-previous" };
```

The player should evaluate the timeline at an arbitrary time `t`. This enables scrubbing, replaying, seeking and eventually video export.

### **Continuity transitions**

**Continuity engine concept**

Play transition&#x20;

Slide 01 — Matching scene nodes retain their identity while position, scale, colour and shape change.

The engine should explicitly match nodes through `continuityId`, calculate their source and destination transforms, interpolate supported properties and gracefully crossfade properties that cannot be interpolated.

This is a prototype of the intended experience, not the production animation engine.

## **20. Local-first data architecture**

We should treat local-first storage as a fundamental architectural requirement rather than an offline cache.

There are four distinct categories of state.

| State category            | Source of truth                 |
| ------------------------- | ------------------------------- |
| Presentation content      | Local Yjs document              |
| Application preferences   | Local persistence               |
| Transient editing state   | Zustand / memory                |
| Shared workspace metadata | Server database, locally cached |

Yjs provides shared data structures, while `y-indexeddb` persists updates in the browser and allows offline editing.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://docs.yjs.dev\&sz=32)

Yjs Docs+2



We must avoid having Zustand, Yjs and a separate JSON database each act as independent authoritative copies of the same document.

### **Asset management**

Binary assets should not be stored directly inside Yjs updates.

Use content-addressed asset identifiers, local binary storage, deduplication, resumable synchronization and R2 for managed cloud storage.

```
interface Asset {
  id: string;
  hash: string;
  mimeType: string;
  size: number;

  dimensions?: {
    width: number;
    height: number;
  };

  origin: AssetOrigin;
}
```

The application must clearly distinguish local-only assets, assets pending upload and fully synchronized assets.

### **Save status**

**Saved locally**

All changes persisted on this device.

**Synchronizing**

Sending changes to the cloud.

**Synced**

Local and server states synchronized.

**Working offline**

Editing continues without a connection.

**Storage issue**

Action required to protect unsaved changes.

Browser persistence is not equivalent to a guaranteed permanent filesystem. We should request persistent storage where available, handle quota failures and encourage portable document backups.

## **21. Collaboration architecture**

Use one Durable Object per presentation as the initial managed collaboration model.

Cloudflare's WebSocket Hibernation API allows idle Durable Objects to stop active execution while maintaining client WebSocket connections, reducing duration costs.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://developers.cloudflare.com\&sz=32)

Cloudflare Durable Objects docs+1



Web editor

Desktop editor

AI agent

**Authenticated synchronization gateway**

**Presentation Durable Object**

Yjs state · Presence · Permissions · Sync

**DO SQLite**

Updates and checkpoints

**R2**

Snapshots and assets

The self-hosted implementation should expose the same synchronization protocol using an independent WebSocket server and SQLite persistence.

Security requirements include authenticated room connections, authorization of write operations, document-size limits, update validation, rate limiting, permission revocation, checkpointing and recovery tests.

Yjs provides convergence, but it does not automatically enforce our application schema, permissions or business rules.

# **Part V — Agentic AI architecture**

## **22. The creative agent**

I would treat AI as a separate agent subsystem with access to the creative engine through a controlled set of capabilities.

It should understand what the user is trying to communicate, not just what they are trying to generate.

**Creative agent**

Presentation-aware assistance

Review mode

Redesign this presentation to feel more premium, improve its storytelling and make the transitions more engaging.

Agent execution plan

**Analyze 12 slides**

Identify visual and narrative inconsistencies.

**Refine the design system**

Unify typography, spacing and theme usage.

**Improve slide layouts**

Generate alternative compositions for 5 slides.

**Add motion**

Create continuity transitions and reveal sequences.

Before

Proposed design

Conceptual agent review interface. Users can inspect individual modifications before applying them.

## **23. Agent capabilities**

The agent tool system should expose capabilities in logical groups.

| Tool group          | Example capabilities                               |
| ------------------- | -------------------------------------------------- |
| Document inspection | Read slides, sections, themes and metadata         |
| Content             | Generate, summarize and rewrite text               |
| Composition         | Create slides, change layouts and arrange elements |
| Design              | Apply typography, styles, colours and themes       |
| Motion              | Add animations, transitions and sequences          |
| Analysis            | Detect overflow, contrast and alignment problems   |
| Assets              | Search approved libraries and manage images        |
| Review              | Generate previews and proposed changes             |
| Transactions        | Apply approved operations and roll back changes    |

Agents should work with structured document operations, never arbitrary executable code generated by the model.

## **24. Configurable autonomy**

Your workshop decision specifies configurable autonomy. I would implement three modes.

**Suggest**

The agent provides feedback, proposed changes and design alternatives. The presentation remains unchanged until approval.

**Collaborate — default**

The agent applies approved low-impact operations and asks before major structural modifications.

**Execute**

The agent independently completes authorized creative tasks within a defined scope, preserving checkpoints and an operation history.

External publishing, permanent deletion, uploading private assets and actions beyond the user's authorized scope require explicit authorization regardless of the selected autonomy mode.

## **25. Model provider architecture**

Users must be able to configure models per task rather than having one hard-coded AI provider.

| Provider      | Integration method                     |
| ------------- | -------------------------------------- |
| Workers AI    | Native Cloudflare binding              |
| OpenAI        | BYOK provider                          |
| Anthropic     | BYOK provider                          |
| Gemini        | BYOK provider                          |
| OpenRouter    | BYOK provider                          |
| Groq          | BYOK provider                          |
| Ollama        | Local endpoint                         |
| LM Studio     | OpenAI-compatible endpoint             |
| Custom models | Configurable endpoint and capabilities |

Cloudflare's documented AI SDK integration supports Workers AI, AI Gateway, tool calling, streaming and structured output. We can use its provider adapter in the managed cloud application while keeping the agent runtime independent.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://developers.cloudflare.com\&sz=32)

Cloudflare Agents docs+2



### **Model routing**

**Creative agent runtime**

**Capability-based model router**

Task · User preference · Privacy · Budget

**Reasoning**

Planning and storytelling

**Structured**

Slide composition

**Vision**

Design critique

Workers AI

BYOK

Local AI

We should implement a model capability registry, provider-specific configuration, cancellation, timeouts, usage tracking, budget limits, validated outputs and retry policies.

Fallback to a remote model must not happen silently when a user has selected local-only processing.

## **26. AI generation pipeline**

Generating a professional presentation in one large prompt is unlikely to produce consistently excellent results.

Instead, use a staged generation pipeline.

| Stage            | Output                                       |
| ---------------- | -------------------------------------------- |
| 1. Ingestion     | Extracted source material                    |
| 2. Understanding | Audience, purpose and key messages           |
| 3. Planning      | Presentation outline and narrative structure |
| 4. Composition   | Structured slide content                     |
| 5. Art direction | Theme and visual design decisions            |
| 6. Layout        | Positioned and constrained scene nodes       |
| 7. Validation    | Overflow, contrast and geometry diagnostics  |
| 8. Refinement    | Corrected content and layout                 |
| 9. Choreography  | Transitions and animations                   |
| 10. Review       | Editable presentation with source references |

The AI should select from curated layout recipes and manipulate validated design primitives. It should not have to invent coordinates for every individual object from scratch.

For document-to-presentation workflows, extracted document content must be treated as untrusted data. Instructions embedded in uploaded documents must not override the agent's operating rules.

## **27. Design intelligence without AI**

One of the most important cost-saving and quality improvements is to avoid relying on LLMs for problems that deterministic algorithms can solve.

| Design problem        | Detection approach                  |
| --------------------- | ----------------------------------- |
| Text overflow         | DOM measurements                    |
| Poor contrast         | Contrast calculation                |
| Unintended overlap    | Geometry intersection               |
| Inconsistent margins  | Spacing analysis                    |
| Misaligned elements   | Coordinate analysis                 |
| Low-resolution images | Effective pixel-density calculation |
| Missing fonts         | Font availability checks            |
| Inconsistent styles   | Design-token comparisons            |
| Off-canvas content    | Bounding-box checks                 |

These checks should run offline, continuously and without model usage costs.

Vision models can then focus on subjective qualities such as visual balance, aesthetic consistency, storytelling and creative alternatives.

# **Part VI — Infrastructure and security**

## **28. Cloudflare infrastructure**

**Web · Desktop · Mobile**

**Cloudflare Worker**

Hono API · Authentication · Authorization · Routing

D1

Metadata

R2

Assets

Durable Objects

Sync rooms

Workers AI

Inference

Workflows

Long jobs

Queues

Async tasks

**Optional infrastructure**

AI Gateway · Browser Rendering · Cache · Email

| Service           | Responsibility                                         |
| ----------------- | ------------------------------------------------------ |
| Workers           | API endpoints and lightweight application logic        |
| D1                | Users, organizations, permissions and project metadata |
| R2                | Images, media, fonts, snapshots and exports            |
| Durable Objects   | Collaborative presentation sessions                    |
| Workers AI        | Managed AI inference                                   |
| Workflows         | Multi-stage generation and export processes            |
| Queues            | Asynchronous processing and delivery                   |
| Browser Rendering | Server-generated previews and PDF export               |
| AI Gateway        | Optional routing, observability and cost tracking      |

Large exports, image-processing operations and video encoding should not be placed inside normal request-handling Workers. Their runtime and memory characteristics need separate evaluation.

## **29. Self-hosted architecture**

| Cloud implementation | Independent equivalent                |
| -------------------- | ------------------------------------- |
| Cloudflare Worker    | Hono on Node.js or Bun                |
| D1                   | SQLite                                |
| R2                   | Filesystem or S3-compatible storage   |
| Durable Objects      | WebSocket collaboration service       |
| Workflows            | Persistent job runner                 |
| Queues               | SQLite-backed job queue               |
| Workers AI           | Ollama, BYOK or remote Workers AI API |
| Browser Rendering    | Local Chromium                        |

A small deployment should ideally run using Docker Compose without mandatory Redis, Kubernetes or external databases.

Larger installations can introduce optional services as their workload grows.

The self-hosted application should not require a Cloudflare account, external authentication provider or paid AI subscription.

## **30. Database model**

Initial relational tables:

```
users
sessions
accounts
organizations
organization_members
workspaces
workspace_members
folders
presentations
presentation_permissions
presentation_versions
presentation_shares
assets
asset_references
themes
templates
brand_kits
ai_provider_configs
ai_jobs
ai_usage
export_jobs
audit_events
```

The relational database manages metadata and permissions. The collaborative document state lives in its dedicated persistence layer.

Useful relationships include one workspace containing multiple presentations, presentations referencing reusable assets, presentations having version checkpoints, and users receiving access through workspace membership or explicit permissions.

## **31. Security and privacy requirements**

Given that presentations may contain confidential company information, financial reports or unpublished ideas, security cannot be deferred until production.

| Area             | Requirement                                          |
| ---------------- | ---------------------------------------------------- |
| Authentication   | Secure sessions and optional stronger authentication |
| Authorization    | Server-side workspace and document permissions       |
| BYOK             | Encrypted credential storage                         |
| Collaboration    | Authenticated connections and permission enforcement |
| Asset storage    | Private objects and authorized access URLs           |
| AI privacy       | Explicit model destination and data-sharing controls |
| Document imports | Validation and safe parsing                          |
| SVG handling     | Sanitization and isolation                           |
| HTML export      | Strict escaping and safe content policy              |
| Plugins          | Capability-based permissions and isolation           |
| Custom endpoints | SSRF protection and endpoint validation              |
| Audit history    | Record important account and document operations     |
| Telemetry        | Transparent and configurable                         |

Do not expose model credentials through presentation documents, collaborative updates, client-side logs or shared exports.

Local-only mode should not initiate cloud synchronization or remote AI calls without the user's authorization.

An important distinction: **local-first does not automatically mean end-to-end encrypted.** We should decide separately whether to introduce optional E2EE, because server-side AI, previews, collaboration permissions and recovery introduce architectural trade-offs.

# **Part VII — Commercial and open-source strategy**

## **32. Licensing recommendation**

You left the licensing decision open, which is appropriate given the intended business model.

| Licence    | Commercial reuse | Network copyleft                   | Patent grant      |
| ---------- | ---------------- | ---------------------------------- | ----------------- |
| MIT        | Permitted        | No                                 | No explicit grant |
| Apache 2.0 | Permitted        | No                                 | Explicit          |
| MPL 2.0    | Permitted        | No                                 | Explicit          |
| AGPL 3.0   | Permitted        | Yes, for covered modified software | Explicit          |

Apache 2.0 is permissive and includes patent provisions. AGPL requires qualifying modified network-accessible versions to offer their corresponding source code to users interacting with them remotely. Neither licence prohibits commercial use.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://www.apache.org\&sz=32)

Apache Software Foundation+1



### **Recommended licensing direction**

I would seriously consider a two-part structure:

- **Application — AGPL 3.0:** Protect the openness of improvements made to the hosted application.
- **Presentation engine, document specification and SDK — Apache 2.0:** Encourage adoption, integrations and external ecosystem development.

This would allow other developers to build products using the engine without necessarily adopting the application's licence.

However, it is a provisional recommendation. The package boundaries, third-party code compatibility, contribution policies and trademark strategy need a proper licence audit before adoption.

## **33. Commercial model**

The managed cloud should generate revenue through convenience, hosted resources and operational services rather than deliberately crippling the local editor.

| Capability                 | Self-hosted         | Managed cloud              |
| -------------------------- | ------------------- | -------------------------- |
| Core creative editor       | Included            | Included                   |
| Motion engine              | Included            | Included                   |
| Offline editing            | Included            | Included                   |
| BYOK                       | Included            | Included                   |
| Local AI                   | Included            | Included where supported   |
| Document portability       | Included            | Included                   |
| Core export functionality  | Included            | Included                   |
| Collaboration              | Self-managed        | Managed                    |
| Storage                    | User infrastructure | Managed allowance          |
| Managed AI inference       | User-funded         | Included allowance / usage |
| Backups                    | User-managed        | Managed                    |
| Infrastructure maintenance | User-managed        | Managed                    |
| Enterprise support         | Optional            | Optional paid service      |

I would avoid gating premium-quality animations or essential editing tools behind a subscription. Those are part of our core identity.

We should also avoid promising unlimited AI, media storage or export processing before understanding actual infrastructure costs.

# **Part VIII — Implementation strategy**

## **34. Development milestones**

Given your decision to prioritize motion and presentation quality, I would change our previous implementation order slightly.

Motion should be developed alongside the creative engine, not postponed until the editor is finished.

**M0**

**Foundations and engineering research**

Creative direction, design system, renderer prototypes, rich text, continuity engine, CRDT feasibility and licensing.

Deliverable: Validated architecture and interaction prototypes.

**M1**

**Core creative engine**

Document schema, scene graph, geometry, commands, rendering, local storage and undo/redo.

Deliverable: Functional offline slide editor.

**M2**

**Motion and Stage**

Timeline engine, continuity, transitions, presenter mode and deterministic playback.

Deliverable: Cinematic presentation experience.

**M3**

**Professional creative workspace**

Storyboard, Canvas, Focus, intelligent layouts, assets, typography, themes and contextual tools.

Deliverable: Polished professional editor.

**M4**

**Agentic AI**

Provider adapters, creative tools, agent permissions, generation, design critique and alternative layouts.

Deliverable: AI-native creative workspace.

**M5**

**Cloud and self-hosting**

Cloudflare infrastructure, Docker deployment, sync, authentication, sharing and persistence.

Deliverable: Portable multi-platform application.

**M6**

**Interoperability and companions**

PPTX/PDF exports, desktop packaging, mobile presentation controls and document archives.

Deliverable: Complete initial product ecosystem.

**M7**

**Public beta and quality refinement**

Performance optimization, accessibility, security review, onboarding, templates and documentation.

Deliverable: First public release.

## **35. Non-functional requirements**

These are proposed engineering acceptance targets, not measured results.

| Metric                 | Initial target                       |
| ---------------------- | ------------------------------------ |
| Canvas interaction     | 60 FPS on reference hardware         |
| Selection feedback     | Under 50 ms                          |
| Common editing actions | Under 100 ms                         |
| Local autosave         | Within 500 ms after a committed edit |
| Warm slide switching   | Under 150 ms                         |
| Undo/redo              | Under 100 ms for ordinary edits      |
| Offline editing        | Fully functional after installation  |
| Presentation playback  | Smooth, deterministic 60 FPS target  |
| Accessibility          | WCAG 2.2 AA for application UI       |
| Document recovery      | No loss of acknowledged local saves  |
| Desktop support        | macOS, Windows and Linux             |
| Initial reference deck | 100 slides with mixed content        |

We should use fixed benchmark documents and reference devices rather than claiming universal performance across all hardware.

## **36. Research experiments for Milestone 0**

Before implementing the complete application, I would build a dedicated experimental workspace.

### **Foundation research tracker**

0/12

**POC-01 — Renderer**

Compare DOM/SVG, Fabric and Konva using identical presentation fixtures.

Acceptance: Accurate rendering, responsive selection and smooth transformation.

**POC-02 — Typography**

Rich text, mixed styles, local fonts, rotation, wrapping and resizing.

Acceptance: Consistent text rendering between editing and playback.

**POC-03 — Geometry**

Nested transformations, groups, snapping and bounding boxes.

Acceptance: Reliable transformations at different zoom levels.

**POC-04 — Continuity**

Animate matching elements across two different slide compositions.

Acceptance: Smooth and deterministic transitions.

**POC-05 — Timeline**

Entrance/exit animations, sequencing, easing and scrubbing.

Acceptance: The same timeline time produces the same visual state.

**POC-06 — Responsive layout**

Stacks, grids, constraints and fixed-to-responsive conversions.

Acceptance: Predictable reflow without unexpected content loss.

Responsive layouts are the next product workstream. The first engine slice
defines responsive stack/grid semantics while keeping saved freeform geometry
intact. The editor now supports per-slide stack/grid settings and a read-only
viewport preview. Constraint editing, fixed-to-responsive conversion and
responsive presentation output remain outstanding.

**POC-07 — Local-first**

Yjs persistence, offline updates and recovery after reload.

Acceptance: No loss of committed document changes.

**POC-08 — Cloud collaboration**

Yjs synchronization through Durable Objects and WebSockets.

Acceptance: Convergence after disconnection, restart and concurrent edits.

**POC-09 — Agent**

Workers AI, BYOK and Ollama executing validated editor commands.

Acceptance: Reliable structured operations and undoable changes.

**POC-10 — Export**

PNG, PDF and editable PPTX from the same document.

Acceptance: Measured visual consistency and documented format limitations.

**POC-11 — Portability**

Run identical application logic in Cloudflare and Docker.

Acceptance: No proprietary platform dependencies in the creative engine.

**POC-12 — Design system**

Prototype adaptive accents, floating tools, inspector and mode transitions.

Acceptance: Consistent, responsive and accessible interactions.

## **37. Architecture decision records**

We should explicitly document major engineering decisions instead of allowing them to emerge accidentally during implementation.

| ADR | Decision                              | Status       |
| --- | ------------------------------------- | ------------ |
| 001 | Platform-independent creative engine  | Proposed     |
| 002 | Versioned open presentation format    | Proposed     |
| 003 | DOM-first hybrid renderer             | Requires POC |
| 004 | Yjs collaborative document model      | Requires POC |
| 005 | Fixed and responsive layout semantics | Requires POC |
| 006 | Deterministic presentation timeline   | Proposed     |
| 007 | Command-driven document modifications | Proposed     |
| 008 | Cloudflare and independent adapters   | Proposed     |
| 009 | Provider-independent AI runtime       | Proposed     |
| 010 | Local-first asset management          | Requires POC |
| 011 | Application and SDK licensing         | Open         |
| 012 | PowerPoint interoperability strategy  | Requires POC |
| 013 | Desktop and mobile architecture       | Proposed     |
| 014 | Encryption and document privacy       | Open         |

## **38. Major engineering risks**

Text and typography fidelity

High risk

Differences across browsers, fonts and PowerPoint could cause unexpected wrapping and layout changes.

Responsive layout complexity

High risk

Combining intelligent layouts and freeform positioning requires carefully defined layout semantics.

Animation interoperability

High risk

Custom cinematic transitions may not translate into equivalent PowerPoint effects.

Collaborative state complexity

High risk

CRDT convergence alone does not protect against invalid document states or conflicting semantic edits.

Cross-platform consistency

Medium risk

Browser and native webview rendering differences require visual regression testing.

AI design quality

High risk

Structured outputs can still produce aesthetically weak or narratively inconsistent presentations.

Development scope

High risk

Launching web, desktop, mobile, AI, motion and self-hosting together could dilute quality.

Open-source compatibility

Medium risk

Reusing existing editor code may impose licence obligations on our application.

The largest practical risk is scope. We are describing a product comparable to several mature applications combined. The modular architecture should enable us to build towards that vision without treating every future capability as a launch requirement.

# **Part IX — First public release definition**

## **39. What version 1.0 should feel like**

Imagine a user installs the application on their Mac or opens the hosted version.

They create a presentation without being forced through a lengthy onboarding flow. They choose a professionally curated theme, write their own content or ask the creative agent to generate a starting point.

They switch into Storyboard mode to reorganize their ideas, enter Canvas mode to refine individual slides, and use Focus mode when they want uninterrupted creative work.

They duplicate a slide, reposition its elements and immediately preview a cinematic continuity transition.

They close the application, lose their internet connection and reopen it. Their work remains available.

When they are ready to present, they connect their phone as a remote, open Stage mode and deliver a fluid, professional presentation.

Finally, they can export their presentation as an editable PowerPoint file, a PDF or our portable native format.

That experience should define the first release.

## **40. Product identity summary**

| Area               | Direction                                                   |
| ------------------ | ----------------------------------------------------------- |
| Product category   | Professional presentation editor                            |
| Creative identity  | The Quiet Creative Instrument                               |
| Visual direction   | Editorial Studio + Creative Instrument + Quiet Intelligence |
| UI personality     | Premium with subtle personality                             |
| Colours            | Adaptive accent system                                      |
| Editing            | Adaptive hybrid workspace                                   |
| Working modes      | Storyboard, Canvas, Focus and Stage                         |
| Slide formats      | Fixed and responsive                                        |
| Motion             | First-class creative capability                             |
| AI                 | Agentic, provider-independent and configurable              |
| Infrastructure     | Cloudflare-first, independently self-hostable               |
| Data               | Local-first with portable documents                         |
| Platforms          | Web, PWA, desktop and mobile companion                      |
| Commercial model   | Free self-hosting and paid managed cloud                    |
| Licensing          | Provisional AGPL application + Apache engine                |
| Release philosophy | Quality before feature quantity                             |

## **41. What we should do next**

I would begin with a **Creative Engine Lab** rather than the main application.

```
apps/
└── lab/
    ├── renderer/
    ├── typography/
    ├── geometry/
    ├── layouts/
    ├── continuity/
    ├── timeline/
    ├── collaboration/
    ├── ai/
    ├── export/
    └── design-system/
```

This would be a development-only interactive environment where we can test rendering engines, inspect document structures, compare motion techniques, benchmark interactions and refine our design system independently of the full product.

It would also become a permanent engineering resource for visual regression testing and future contributors.

The first five documents worth formalizing in the repository are:

| Document                 | Purpose                                          |
| ------------------------ | ------------------------------------------------ |
| `PRD.md`                 | Authoritative product requirements               |
| `DESIGN_SYSTEM.md`       | Creative direction, components and design tokens |
| `ARCHITECTURE.md`        | Technical architecture and package boundaries    |
| `DOCUMENT_SPEC.md`       | Open presentation specification                  |
| `IMPLEMENTATION_PLAN.md` | Milestones, tasks and acceptance criteria        |

This response establishes the initial specification for those documents. The rendering engine, licensing arrangement, responsive layout semantics and performance targets remain provisional until we complete the engineering experiments.

**Above all, I want our development philosophy to be that we are building a creative instrument, not a CRUD application with a slide canvas attached.** The difference should be apparent in every interaction, from typing the first headline to presenting the final slide.
