import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Coins,
  Copy,
  Flag,
  Layers,
  Map as MapIcon,
  Play,
  Plus,
  Save,
  Settings2,
  ShieldAlert,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { CustomLevelDef, CustomSegmentNode, ModularSegmentKind, SaveData, WorldId } from '../types/game';
import { WORLDS, WORLD_MAP } from '../data/worlds';
import {
  BLUEPRINT_MAP,
  MODULAR_BLUEPRINTS,
  createSegmentNode,
  validateCustomLevel,
} from '../game/modularSegments';
import { t } from '../i18n/translations';
import { ScreenHeader, ScreenShell, SliderRow } from '../components/UIKit';
import { soundEngine } from '../audio/soundEngine';

interface LevelEditorScreenProps {
  save: SaveData;
  initialLevel?: CustomLevelDef | null;
  onBack: () => void;
  onSaveCustomLevel: (level: CustomLevelDef) => void;
  onTestCustomLevel: (level: CustomLevelDef) => void;
}

type EditorTab = 'track' | 'pieces' | 'setup';

function makeStarterDraft(lang: 'pl' | 'en'): CustomLevelDef {
  return {
    id: `custom_${Date.now()}`,
    name: lang === 'pl' ? 'Mój Tor 3D' : 'My 3D Track',
    worldId: 'sky',
    baseSpeed: 14.5,
    segments: [
      createSegmentNode('straight'),
      createSegmentNode('slalom'),
      createSegmentNode('boost_pad'),
      createSegmentNode('checkpoint'),
      createSegmentNode('ramp_up'),
    ],
    updatedAt: Date.now(),
  };
}

interface TemplatePreset {
  id: string;
  name: { pl: string; en: string };
  worldId: WorldId;
  baseSpeed: number;
  kinds: ModularSegmentKind[];
}

const EDITOR_TEMPLATES: TemplatePreset[] = [
  {
    id: 'sprint',
    name: { pl: 'Podniebny Sprint', en: 'Skyline Sprint' },
    worldId: 'sky',
    baseSpeed: 15.5,
    kinds: ['straight', 'boost_pad', 'curve_right', 'checkpoint', 'ramp_up', 'split_bonus'],
  },
  {
    id: 'ice',
    name: { pl: 'Lodowy Slalom', en: 'Glacial Slalom' },
    worldId: 'ice',
    baseSpeed: 14.5,
    kinds: ['ice_bridge', 'curve_left', 'slalom', 'checkpoint', 'bouncy_pad', 'fragile_bridge'],
  },
  {
    id: 'neon',
    name: { pl: 'Neonowy Tor', en: 'Neon Rush' },
    worldId: 'neon',
    baseSpeed: 16.5,
    kinds: ['boost_pad', 'sweeper', 'moving_bridge', 'checkpoint', 'split_bonus', 'ramp_up'],
  },
];

const PIECE_CATEGORIES: Array<{
  id: string;
  label: { pl: string; en: string };
  kinds: ModularSegmentKind[];
}> = [
  {
    id: 'basic',
    label: { pl: 'Trasa i Skoki', en: 'Path & Jumps' },
    kinds: ['straight', 'curve_left', 'curve_right', 'ramp_up', 'checkpoint'],
  },
  {
    id: 'surfaces',
    label: { pl: 'Specjalne Nawierzchnie', en: 'Special Surfaces' },
    kinds: ['boost_pad', 'ice_bridge', 'bouncy_pad', 'sticky_zone', 'fragile_bridge'],
  },
  {
    id: 'hazards',
    label: { pl: 'Przeszkody i Bonusy', en: 'Hazards & Bonus' },
    kinds: ['jump_hurdle', 'slalom', 'sweeper', 'moving_bridge', 'split_bonus'],
  },
];

export const LevelEditorScreen: React.FC<LevelEditorScreenProps> = ({
  save,
  initialLevel,
  onBack,
  onSaveCustomLevel,
  onTestCustomLevel,
}) => {
  const lang = save.settings.language;
  const copy = t(lang);

  const [draft, setDraft] = useState<CustomLevelDef>(() =>
    initialLevel ? { ...initialLevel, segments: [...initialLevel.segments] } : makeStarterDraft(lang),
  );
  const [activeTab, setActiveTab] = useState<EditorTab>('track');
  const [selectedUid, setSelectedUid] = useState<string | null>(
    () => (initialLevel?.segments[0]?.uid ?? null),
  );
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (initialLevel) {
      setDraft({ ...initialLevel, segments: [...initialLevel.segments] });
      setSelectedUid(initialLevel.segments[0]?.uid ?? null);
    }
  }, [initialLevel]);

  useEffect(() => {
    if (draft.segments.length > 0 && !draft.segments.some((s) => s.uid === selectedUid)) {
      setSelectedUid(draft.segments[0].uid);
    } else if (draft.segments.length === 0) {
      setSelectedUid(null);
    }
  }, [draft.segments, selectedUid]);

  const validation = useMemo(() => validateCustomLevel(draft), [draft]);
  const estimatedSeconds = Math.max(
    1,
    Math.round((validation.totalLength + 36) / Math.max(10, draft.baseSpeed)),
  );
  const coinsTotal = useMemo(
    () =>
      draft.segments.reduce(
        (acc, node) => acc + (node.hasCoins ? (node.kind === 'split_bonus' || node.kind === 'checkpoint' ? 3 : 2) : 0),
        0,
      ),
    [draft.segments],
  );

  // Compute SVG top-down blueprint layout (START at bottom -> FINISH at top)
  const blueprintNodes = useMemo(() => {
    let x = 0;
    let z = 0;
    return draft.segments.map((node, index) => {
      const bp = BLUEPRINT_MAP[node.kind] || BLUEPRINT_MAP.straight;
      const leanDx = node.rotationAngle * 1.6;
      const nextX = node.kind === 'ramp_up' || node.kind === 'split_bonus' ? x + leanDx : x + bp.dx + leanDx;
      const w = Math.max(3.6, Math.min(8.0, bp.defaultWidth + node.widthDelta));
      const item = {
        node,
        bp,
        index,
        xStart: x,
        xEnd: nextX,
        zStart: z,
        zEnd: z + bp.length,
        width: w,
      };
      x = nextX;
      z += bp.length;
      return item;
    });
  }, [draft.segments]);

  const selectedIndex = draft.segments.findIndex((s) => s.uid === selectedUid);
  const selectedNode = selectedIndex >= 0 ? draft.segments[selectedIndex] : null;
  const activeWorld = WORLD_MAP[draft.worldId] || WORLDS[0];

  const showToast = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 1800);
  };

  const addSegment = (kind: ModularSegmentKind, insertAfterSelected = false) => {
    soundEngine.play('click');
    const created = createSegmentNode(kind);
    setDraft((prev) => {
      const next = [...prev.segments];
      if (insertAfterSelected && selectedIndex >= 0) {
        next.splice(selectedIndex + 1, 0, created);
      } else {
        next.push(created);
      }
      return {
        ...prev,
        segments: next,
        updatedAt: Date.now(),
      };
    });
    setSelectedUid(created.uid);
    const name = BLUEPRINT_MAP[kind]?.name[lang] || kind;
    showToast(`+ ${name}`);
  };

  const duplicateSegment = (idx: number) => {
    const src = draft.segments[idx];
    if (!src) return;
    soundEngine.play('click');
    const clone: CustomSegmentNode = {
      ...src,
      uid: `seg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    };
    setDraft((prev) => {
      const next = [...prev.segments];
      next.splice(idx + 1, 0, clone);
      return { ...prev, segments: next, updatedAt: Date.now() };
    });
    setSelectedUid(clone.uid);
  };

  const updateSegment = (uid: string, patch: Partial<CustomSegmentNode>) => {
    setDraft((prev) => ({
      ...prev,
      segments: prev.segments.map((s) => (s.uid === uid ? { ...s, ...patch } : s)),
      updatedAt: Date.now(),
    }));
  };

  const moveSegment = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draft.segments.length) return;
    soundEngine.play('click');
    setDraft((prev) => {
      const next = [...prev.segments];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return { ...prev, segments: next, updatedAt: Date.now() };
    });
  };

  const removeSegment = (uid: string) => {
    soundEngine.play('click');
    setDraft((prev) => ({
      ...prev,
      segments: prev.segments.filter((s) => s.uid !== uid),
      updatedAt: Date.now(),
    }));
  };

  const applyTemplate = (tpl: TemplatePreset) => {
    soundEngine.play('buy');
    const nodes = tpl.kinds.map((k) => createSegmentNode(k));
    setDraft((prev) => ({
      ...prev,
      name: tpl.name[lang],
      worldId: tpl.worldId,
      baseSpeed: tpl.baseSpeed,
      segments: nodes,
      updatedAt: Date.now(),
    }));
    setSelectedUid(nodes[0]?.uid ?? null);
    setActiveTab('track');
    showToast(tpl.name[lang]);
  };

  const handleSave = () => {
    const clean: CustomLevelDef = {
      ...draft,
      name: draft.name.trim() || (lang === 'pl' ? 'Własny Tor' : 'Custom Track'),
      updatedAt: Date.now(),
    };
    setDraft(clean);
    onSaveCustomLevel(clean);
    soundEngine.play('buy');
    showToast(copy.savedLevelDone);
  };

  const handleTest = () => {
    if (!validation.valid) {
      soundEngine.play('gameover');
      showToast(copy.trackInvalid);
      return;
    }
    const clean: CustomLevelDef = {
      ...draft,
      name: draft.name.trim() || (lang === 'pl' ? 'Własny Tor' : 'Custom Track'),
      updatedAt: Date.now(),
    };
    onSaveCustomLevel(clean);
    soundEngine.play('click');
    onTestCustomLevel(clean);
  };

  // Compute SVG bounding box
  const totalZ = Math.max(40, validation.totalLength);
  const svgWidth = 320;
  const svgHeight = 144;
  const maxAbsX = Math.max(
    8,
    ...blueprintNodes.flatMap((n) => [Math.abs(n.xStart), Math.abs(n.xEnd)]),
  );

  const mapX = (worldX: number) => svgWidth / 2 + (worldX / (maxAbsX + 5)) * (svgWidth * 0.42);
  const mapY = (worldZ: number) => 126 - (worldZ / totalZ) * 106;

  return (
    <ScreenShell>
      <ScreenHeader
        title={copy.levelEditorTitle}
        onBack={onBack}
        rightSlot={
          <button
            type="button"
            onClick={() => {
              soundEngine.play('click');
              const fresh = makeStarterDraft(lang);
              setDraft(fresh);
              setSelectedUid(fresh.segments[0]?.uid ?? null);
            }}
            className="min-h-[36px] px-3 rounded-xl bg-[#567BFA]/25 border border-[#567BFA]/50 text-xs font-bold text-white flex items-center gap-1 cursor-pointer hover:bg-[#567BFA]/35"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{copy.editorNewProject}</span>
          </button>
        }
      />

      {/* Compact Live Telemetry & Tabs Header */}
      <div className="px-4 pt-3 pb-2 border-b border-white/10 bg-[#0D1626]/70 flex flex-col gap-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex items-center gap-2">
            <span
              className="w-3 h-3 rounded-full shrink-0 border border-white/40"
              style={{ backgroundColor: activeWorld.edgeColor }}
            />
            <span className="font-display text-sm font-bold text-white truncate">{draft.name}</span>
          </div>
          <div
            className={`px-2.5 py-1 rounded-lg text-[11px] font-mono-num font-bold flex items-center gap-1.5 shrink-0 ${
              validation.valid
                ? 'bg-[#52D6A0]/18 text-[#52D6A0] border border-[#52D6A0]/40'
                : 'bg-[#FF6577]/18 text-[#FF6577] border border-[#FF6577]/40'
            }`}
          >
            {validation.valid ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <XCircle className="w-3.5 h-3.5" />
            )}
            <span>
              {validation.totalLength}m · ~{estimatedSeconds}s · {coinsTotal}c
            </span>
          </div>
        </div>

        {/* 3 Clear Navigation Tabs */}
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              ['track', copy.editorTabTrack, <MapIcon key="i" className="w-3.5 h-3.5" />],
              ['pieces', copy.editorTabPieces, <Layers key="i" className="w-3.5 h-3.5" />],
              ['setup', copy.editorTabSetup, <Settings2 key="i" className="w-3.5 h-3.5" />],
            ] as Array<[EditorTab, string, React.ReactNode]>
          ).map(([tab, label, icon]) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                soundEngine.play('click');
                setActiveTab(tab);
              }}
              className={`min-h-[38px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                activeTab === tab
                  ? 'bg-[#567BFA] text-white shadow'
                  : 'bg-white/7 text-[#DCE3EA]/75 hover:bg-white/12'
              }`}
            >
              {icon}
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Scrollable Workspace */}
      <div className="flex-1 overflow-y-auto custom-scroll p-4 flex flex-col gap-3.5">
        {notice && (
          <div className="px-4 py-2 rounded-2xl bg-[#52D6A0] text-[#17253D] text-xs font-extrabold text-center shadow">
            {notice}
          </div>
        )}

        {/* TAB 1: TRACK MAP + SELECTED INSPECTOR + LIST */}
        {activeTab === 'track' && (
          <>
            {/* Interactive Top-Down Blueprint Map */}
            <div
              className="p-3 rounded-2xl border border-white/12 flex flex-col gap-2"
              style={{
                background: `linear-gradient(180deg, ${activeWorld.skyTop}55 0%, #0D1626 100%)`,
              }}
            >
              <div className="flex items-center justify-between text-[11px] font-bold text-[#DCE3EA]/85">
                <span>{copy.editorBlueprintTitle}</span>
                <span className="font-mono-num text-[#52D6A0]">
                  {draft.segments.length} {copy.editorTabPieces.toLowerCase()}
                </span>
              </div>

              <svg
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                className="w-full h-36 rounded-xl bg-[#09111F]/80 border border-white/10"
              >
                {/* Subtle Blueprint Grid */}
                {[40, 80, 120, 160, 200, 240, 280].map((gx) => (
                  <line
                    key={gx}
                    x1={gx}
                    y1={0}
                    x2={gx}
                    y2={svgHeight}
                    stroke="rgba(255,255,255,0.05)"
                    strokeWidth={1}
                  />
                ))}
                {[30, 60, 90, 120].map((gy) => (
                  <line
                    key={gy}
                    x1={0}
                    y1={gy}
                    x2={svgWidth}
                    y2={gy}
                    stroke="rgba(255,255,255,0.05)"
                    strokeWidth={1}
                  />
                ))}

                {/* Start marker */}
                <text
                  x={mapX(0)}
                  y={138}
                  textAnchor="middle"
                  fill="#52D6A0"
                  fontSize="8"
                  fontWeight="bold"
                >
                  START
                </text>

                {/* Segment polygons */}
                {blueprintNodes.map((n) => {
                  const x1 = mapX(n.xStart);
                  const x2 = mapX(n.xEnd);
                  const y1 = mapY(n.zStart);
                  const y2 = mapY(n.zEnd);
                  const halfPx = Math.max(8, (n.width / 6) * 14);
                  const isSelected = n.node.uid === selectedUid;
                  const pts = `${x1 - halfPx},${y1} ${x1 + halfPx},${y1} ${x2 + halfPx},${y2} ${x2 - halfPx},${y2}`;
                  const midX = (x1 + x2) / 2;
                  const midY = (y1 + y2) / 2;

                  return (
                    <g
                      key={n.node.uid}
                      onClick={() => {
                        soundEngine.play('click');
                        setSelectedUid(n.node.uid);
                      }}
                      className="cursor-pointer"
                    >
                      <polygon
                        points={pts}
                        fill={n.bp.accentColor}
                        fillOpacity={isSelected ? 0.92 : 0.48}
                        stroke={isSelected ? '#FFFFFF' : 'rgba(255,255,255,0.35)'}
                        strokeWidth={isSelected ? 2 : 1}
                      />
                      {n.node.kind === 'checkpoint' && (
                        <line
                          x1={midX - halfPx}
                          y1={midY}
                          x2={midX + halfPx}
                          y2={midY}
                          stroke="#52D6A0"
                          strokeWidth={2.5}
                        />
                      )}
                      {n.node.hasCoins && (
                        <circle cx={midX - 4} cy={midY} r={2.3} fill="#FFD45A" />
                      )}
                      {n.node.hasObstacle && n.node.kind !== 'checkpoint' && (
                        <rect
                          x={midX + 2}
                          y={midY - 2.5}
                          width={5}
                          height={5}
                          rx={1}
                          fill="#FF6577"
                        />
                      )}
                    </g>
                  );
                })}

                {/* Finish marker */}
                {blueprintNodes.length > 0 && (
                  <text
                    x={mapX(blueprintNodes[blueprintNodes.length - 1].xEnd)}
                    y={14}
                    textAnchor="middle"
                    fill="#FFD45A"
                    fontSize="8"
                    fontWeight="bold"
                  >
                    META
                  </text>
                )}
              </svg>

              <div className="flex items-center justify-between gap-2 text-[10px] text-[#DCE3EA]/70">
                <span>{copy.editorSelectHint}</span>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.play('click');
                    setActiveTab('pieces');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#52D6A0]/20 text-[#52D6A0] font-bold flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Plus className="w-3 h-3" />
                  <span>{copy.addSegment}</span>
                </button>
              </div>
            </div>

            {/* Selected Segment Inspector */}
            {selectedNode && selectedIndex >= 0 && (
              <div className="p-3.5 rounded-2xl bg-[#1E3152]/90 border border-[#567BFA]/60 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0"
                      style={{
                        backgroundColor:
                          (BLUEPRINT_MAP[selectedNode.kind] || BLUEPRINT_MAP.straight).accentColor,
                      }}
                    />
                    <span className="font-mono-num text-xs font-bold text-[#FFD45A]">
                      #{selectedIndex + 1}
                    </span>
                    <span className="font-display text-sm font-extrabold text-white truncate">
                      {(BLUEPRINT_MAP[selectedNode.kind] || BLUEPRINT_MAP.straight).name[lang]}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={selectedIndex === 0}
                      onClick={() => moveSegment(selectedIndex, -1)}
                      className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-30 flex items-center justify-center text-white cursor-pointer"
                      aria-label="Move up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={selectedIndex === draft.segments.length - 1}
                      onClick={() => moveSegment(selectedIndex, 1)}
                      className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-30 flex items-center justify-center text-white cursor-pointer"
                      aria-label="Move down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicateSegment(selectedIndex)}
                      className="w-8 h-8 rounded-lg bg-[#567BFA]/25 hover:bg-[#567BFA]/45 flex items-center justify-center text-white cursor-pointer"
                      title={copy.editorDuplicate}
                      aria-label={copy.editorDuplicate}
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeSegment(selectedNode.uid)}
                      className="w-8 h-8 rounded-lg bg-[#FF6577]/20 hover:bg-[#FF6577]/40 flex items-center justify-center text-[#FF6577] cursor-pointer"
                      aria-label="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Lean / Direction chips */}
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      [-1, `↙ ${copy.rotateLeft}`],
                      [0, `⬆ ${copy.rotateCenter}`],
                      [1, `↗ ${copy.rotateRight}`],
                    ] as Array<[-1 | 0 | 1, string]>
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => {
                        soundEngine.play('click');
                        updateSegment(selectedNode.uid, { rotationAngle: val });
                      }}
                      className={`min-h-[34px] rounded-xl text-[11px] font-bold cursor-pointer ${
                        selectedNode.rotationAngle === val
                          ? 'bg-[#567BFA] text-white'
                          : 'bg-white/8 text-[#DCE3EA]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Width chips */}
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      [-1, copy.editorWidthNarrow],
                      [0, copy.editorWidthNormal],
                      [1.2, copy.editorWidthWide],
                    ] as Array<[number, string]>
                  ).map(([wd, label]) => (
                    <button
                      key={wd}
                      type="button"
                      onClick={() => {
                        soundEngine.play('click');
                        updateSegment(selectedNode.uid, { widthDelta: wd });
                      }}
                      className={`min-h-[32px] rounded-xl text-[11px] font-semibold cursor-pointer ${
                        Math.abs((selectedNode.widthDelta || 0) - wd) < 0.2
                          ? 'bg-[#38BDF8]/30 border border-[#38BDF8] text-white'
                          : 'bg-white/6 text-[#DCE3EA]/75'
                      }`}
                    >
                      {copy.widthLabel}: {label}
                    </button>
                  ))}
                </div>

                {/* Coins & Obstacle toggles */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.play('click');
                      updateSegment(selectedNode.uid, { hasCoins: !selectedNode.hasCoins });
                    }}
                    className={`flex-1 min-h-[36px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                      selectedNode.hasCoins
                        ? 'bg-[#FFD45A]/22 text-[#FFD45A] border border-[#FFD45A]/50'
                        : 'bg-white/6 text-[#DCE3EA]/55'
                    }`}
                  >
                    <Coins className="w-3.5 h-3.5" />
                    <span>{copy.coinsToggleLabel}</span>
                  </button>

                  {selectedNode.kind !== 'checkpoint' && selectedNode.kind !== 'split_bonus' && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.play('click');
                        updateSegment(selectedNode.uid, { hasObstacle: !selectedNode.hasObstacle });
                      }}
                      className={`flex-1 min-h-[36px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                        selectedNode.hasObstacle
                          ? 'bg-[#FF6577]/22 text-[#FF6577] border border-[#FF6577]/50'
                          : 'bg-white/6 text-[#DCE3EA]/55'
                      }`}
                    >
                      <ShieldAlert className="w-3.5 h-3.5" />
                      <span>{copy.obstacleToggleLabel}</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Compact Ordered Segment List */}
            <div className="flex flex-col gap-1.5">
              {draft.segments.map((node, idx) => {
                const bp = BLUEPRINT_MAP[node.kind] || BLUEPRINT_MAP.straight;
                const isSelected = node.uid === selectedUid;
                return (
                  <button
                    key={node.uid}
                    type="button"
                    onClick={() => {
                      soundEngine.play('click');
                      setSelectedUid(node.uid);
                    }}
                    className={`w-full px-3 py-2.5 rounded-2xl border text-left flex items-center justify-between gap-2 transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#567BFA]/20 border-[#567BFA]'
                        : 'bg-white/5 border-white/8 hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-1.5 h-7 rounded-full shrink-0"
                        style={{ backgroundColor: bp.accentColor }}
                      />
                      <span className="font-mono-num text-xs text-[#DCE3EA]/65 w-5 shrink-0">
                        #{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="font-display text-xs font-bold text-white truncate">
                          {bp.name[lang]}
                        </div>
                        <div className="text-[10px] text-[#DCE3EA]/65 flex items-center gap-1.5">
                          <span className="font-mono-num">{bp.length}m</span>
                          <span>·</span>
                          <span>
                            {node.rotationAngle === -1
                              ? '↙'
                              : node.rotationAngle === 1
                                ? '↗'
                                : '⬆'}
                          </span>
                          {node.widthDelta !== 0 && (
                            <span className="text-[#38BDF8]">
                              {node.widthDelta > 0 ? copy.editorWidthWide : copy.editorWidthNarrow}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {node.hasCoins && <Coins className="w-3.5 h-3.5 text-[#FFD45A]" />}
                      {node.hasObstacle && node.kind !== 'checkpoint' && (
                        <ShieldAlert className="w-3.5 h-3.5 text-[#FF6577]" />
                      )}
                      {node.kind === 'checkpoint' && <Flag className="w-3.5 h-3.5 text-[#52D6A0]" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {/* TAB 2: CATEGORIZED PIECES PALETTE */}
        {activeTab === 'pieces' && (
          <div className="flex flex-col gap-4 pb-2">
            {PIECE_CATEGORIES.map((cat) => (
              <div key={cat.id} className="flex flex-col gap-2">
                <div className="text-xs font-bold text-[#52D6A0] px-1">{cat.label[lang]}</div>
                <div className="grid grid-cols-2 gap-2">
                  {cat.kinds.map((kind) => {
                    const bp = BLUEPRINT_MAP[kind];
                    if (!bp) return null;
                    return (
                      <button
                        key={bp.kind}
                        type="button"
                        onClick={() => addSegment(bp.kind, true)}
                        className="p-3 rounded-2xl bg-white/6 hover:bg-white/12 border border-white/10 text-left flex flex-col gap-1.5 active:scale-[0.98] transition-all cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span
                            className="px-2 py-0.5 rounded-md text-[10px] font-mono-num font-bold text-[#0D1626]"
                            style={{ backgroundColor: bp.accentColor }}
                          >
                            +{bp.length}m
                          </span>
                          <Plus className="w-3.5 h-3.5 text-[#52D6A0]" />
                        </div>
                        <div className="font-display text-xs font-bold text-white truncate">
                          {bp.name[lang]}
                        </div>
                        <div className="text-[10px] text-[#DCE3EA]/70 line-clamp-2 leading-snug">
                          {bp.description[lang]}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* TAB 3: LEVEL SETUP, TEMPLATES, SAVED PROJECTS & VALIDATION */}
        {activeTab === 'setup' && (
          <div className="flex flex-col gap-4">
            {/* Saved Projects */}
            {save.customLevels.length > 0 && (
              <div className="flex flex-col gap-2">
                <div className="text-xs font-bold text-[#567BFA] px-1">{copy.customLevelsTitle}</div>
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {save.customLevels.map((lvl) => (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => {
                        soundEngine.play('click');
                        setDraft({ ...lvl, segments: [...lvl.segments] });
                        setSelectedUid(lvl.segments[0]?.uid ?? null);
                      }}
                      className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold shrink-0 cursor-pointer ${
                        draft.id === lvl.id
                          ? 'bg-[#567BFA] text-white'
                          : 'bg-white/8 text-[#DCE3EA] hover:bg-white/14'
                      }`}
                    >
                      {lvl.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Starter Templates */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#FFD45A] px-1">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{copy.editorTemplatesTitle}</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {EDITOR_TEMPLATES.map((tpl) => {
                  const w = WORLD_MAP[tpl.worldId];
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => applyTemplate(tpl)}
                      className="p-2.5 rounded-2xl border border-white/12 text-left flex flex-col gap-1 cursor-pointer hover:brightness-110"
                      style={{
                        background: `linear-gradient(135deg, ${w.skyTop}AA 0%, ${w.trackAccent}44 100%)`,
                      }}
                    >
                      <span className="font-display text-xs font-bold text-white leading-tight">
                        {tpl.name[lang]}
                      </span>
                      <span className="font-mono-num text-[10px] text-[#DCE3EA]/80">
                        {tpl.kinds.length} seg
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Name, World Theme, Base Speed */}
            <div className="p-3.5 rounded-2xl bg-white/6 border border-white/10 flex flex-col gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-[#DCE3EA]/80">{copy.levelNameLabel}</span>
                <input
                  type="text"
                  maxLength={28}
                  value={draft.name}
                  onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#101B30] border border-white/15 text-sm font-semibold text-white outline-none focus:border-[#567BFA]"
                />
              </label>

              <div className="grid grid-cols-2 gap-1.5">
                {WORLDS.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => {
                      soundEngine.play('click');
                      setDraft((p) => ({ ...p, worldId: w.id as WorldId }));
                    }}
                    className={`min-h-[38px] px-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer border ${
                      draft.worldId === w.id
                        ? 'bg-[#567BFA]/30 border-[#567BFA] text-white'
                        : 'bg-white/6 border-white/8 text-[#DCE3EA]/80'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: w.edgeColor }}
                    />
                    <span className="truncate">{w.name[lang]}</span>
                  </button>
                ))}
              </div>

              <SliderRow
                label={copy.trackSpeedLabel}
                value={Math.round(draft.baseSpeed)}
                min={11}
                max={20}
                step={1}
                suffix=" m/s"
                onChange={(val) => setDraft((p) => ({ ...p, baseSpeed: val }))}
              />
            </div>

            {/* Validation Checklist */}
            <div className="p-3.5 rounded-2xl bg-white/6 border border-white/10 flex flex-col gap-2 text-xs">
              <div className="font-bold text-white">{copy.validateTrack}</div>
              <CheckItem ok={draft.segments.length >= 3} label={copy.editorCheckSegs} />
              <CheckItem ok={validation.totalLength >= 36} label={copy.editorCheckLen} />
              <CheckItem
                ok={validation.checkpointCount >= 1}
                label={`${copy.editorCheckCp} (${validation.checkpointCount})`}
              />
            </div>
          </div>
        )}
      </div>

      {/* Bottom Sticky Actions: Save & Test */}
      <div className="p-4 pt-3 border-t border-white/10 bg-[#101B30] grid grid-cols-2 gap-2.5 shrink-0">
        <button
          type="button"
          onClick={handleSave}
          className="min-h-[48px] rounded-2xl bg-white/12 hover:bg-white/18 font-display text-sm font-bold text-white flex items-center justify-center gap-2 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>{copy.saveLevel}</span>
        </button>
        <button
          type="button"
          onClick={handleTest}
          className={`min-h-[48px] rounded-2xl font-display text-sm font-bold flex items-center justify-center gap-2 cursor-pointer ${
            validation.valid
              ? 'bg-gradient-to-r from-[#52D6A0] to-[#567BFA] text-[#17253D] hover:brightness-110'
              : 'bg-white/10 text-[#DCE3EA]/50'
          }`}
        >
          <Play className="w-4 h-4 fill-current" />
          <span>{copy.testLevel}</span>
        </button>
      </div>
    </ScreenShell>
  );
};

const CheckItem: React.FC<{ ok: boolean; label: string }> = ({ ok, label }) => (
  <div className={`flex items-center gap-2 font-semibold ${ok ? 'text-[#52D6A0]' : 'text-[#DCE3EA]/60'}`}>
    {ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <XCircle className="w-4 h-4 shrink-0" />}
    <span>{label}</span>
  </div>
);
