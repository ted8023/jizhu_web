"use client"

import { useMemo, useState } from "react"
import {
  ArrowDownToLine,
  ArrowLeft,
  Check,
  ChevronDown,
  CircleHelp,
  Compass,
  DoorOpen,
  Grid2X2,
  LampDesk,
  Layers3,
  Lightbulb,
  Move3D,
  RotateCcw,
  Ruler,
  Sofa,
  Sparkles,
  Sun,
} from "lucide-react"
import { RoomScene, roomDefinitions, type Room } from "@/components/room-scene"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

type PanelMode = "room" | "materials" | "lighting"

const finishLabels = ["自然浅橡", "暖灰洞石", "烟熏胡桃"]

const designPresets = [
  { name: "自然温润", detail: "浅橡木与柔和暖光", finishIndex: 0, brightness: 78, ambience: 46, swatch: "linear-gradient(135deg, #d6bd99, #efe4d2)" },
  { name: "石材雅致", detail: "暖灰石材与克制氛围", finishIndex: 1, brightness: 64, ambience: 30, swatch: "linear-gradient(135deg, #9b9b94, #d4d0c7)" },
  { name: "胡桃静谧", detail: "深色木纹与层次灯光", finishIndex: 2, brightness: 52, ambience: 65, swatch: "linear-gradient(135deg, #584338, #b08c68)" },
]

export function InteriorStudio() {
  const [activeRoomId, setActiveRoomId] = useState(roomDefinitions[0].id)
  const [viewMode, setViewMode] = useState<"3d" | "plan" | "wireframe" | "whole">("3d")
  const [panelMode, setPanelMode] = useState<PanelMode>("room")
  const [lightsOn, setLightsOn] = useState(true)
  const [brightness, setBrightness] = useState(78)
  const [ambience, setAmbience] = useState(46)
  const [finishByRoom, setFinishByRoom] = useState<Record<string, number>>({})
  const [saved, setSaved] = useState(false)
  const [notice, setNotice] = useState("")
  const activeRoom = useMemo(() => roomDefinitions.find((room) => room.id === activeRoomId) ?? roomDefinitions[0], [activeRoomId])
  const selectedFinish = finishByRoom[activeRoom.id] ?? 0
  const finishColor = activeRoom.palette[selectedFinish]

  const chooseRoom = (room: Room) => {
    setActiveRoomId(room.id)
    setPanelMode("room")
    setSaved(false)
  }

  const announce = (message: string) => {
    setNotice(message)
    window.setTimeout(() => setNotice(""), 2600)
  }

  return (
    <main className="studio-shell">
      <header className="studio-header">
        <div className="brand-lockup">
          <button className="neo-icon-button back-button" type="button" aria-label="返回项目列表" onClick={() => announce("已返回项目总览")}>
            <ArrowLeft aria-hidden="true" />
          </button>
          <div className="brand-mark" aria-hidden="true"><span /><span /><span /><span /></div>
          <div className="brand-copy">
            <span className="brand-name">FORME <span>STUDIO</span></span>
            <span className="brand-caption">室内设计工作室</span>
          </div>
        </div>

        <div className="project-heading">
          <span className="project-breadcrumb">我的项目 <span>/</span> 城市栖居</span>
          <button className="project-name-button" type="button" onClick={() => announce("项目名称：城市栖居 · 145㎡")}>城市栖居 <ChevronDown aria-hidden="true" /></button>
        </div>

        <div className="header-actions">
          <span className={`save-state${saved ? " is-saved" : ""}`} aria-live="polite"><span />{saved ? "所有更改已保存" : "已自动保存"}</span>
          <button className="neo-button export-button" type="button" onClick={() => { setSaved(true); window.print() }}>
            <ArrowDownToLine aria-hidden="true" /> 导出方案
          </button>
          <button className="profile-button" type="button" aria-label="设计师个人资料" onClick={() => announce("设计师：林知夏")}><span>林</span></button>
        </div>
      </header>

      <div className="studio-body">
        <nav className="tool-rail" aria-label="设计工具">
          <div className="rail-main-tools">
            <button className={`neo-icon-button rail-button${panelMode === "room" ? " is-active" : ""}`} type="button" aria-label="空间属性" aria-pressed={panelMode === "room"} onClick={() => setPanelMode("room")}><DoorOpen aria-hidden="true" /></button>
            <button className={`neo-icon-button rail-button${panelMode === "materials" ? " is-active" : ""}`} type="button" aria-label="材质搭配" aria-pressed={panelMode === "materials"} onClick={() => setPanelMode("materials")}><Layers3 aria-hidden="true" /></button>
            <button className={`neo-icon-button rail-button${panelMode === "lighting" ? " is-active" : ""}`} type="button" aria-label="灯光设置" aria-pressed={panelMode === "lighting"} onClick={() => setPanelMode("lighting")}><LampDesk aria-hidden="true" /></button>
            <button className="neo-icon-button rail-button" type="button" aria-label="尺寸标注" onClick={() => announce("尺寸标注已开启")}><Ruler aria-hidden="true" /></button>
          </div>
          <div className="rail-bottom-tools">
            <button className="neo-icon-button rail-button" type="button" aria-label="帮助" onClick={() => announce("拖动模型可旋转，滚轮可缩放")}><CircleHelp aria-hidden="true" /></button>
            <div className="rail-divider" />
            <span className="rail-version">V 1.0</span>
          </div>
        </nav>

        <section className="workspace" aria-label="房间设计画布">
          <div className="canvas-topline">
            <div className="canvas-title">
              <span className="canvas-overline">空间方案 · 2025</span>
              <h1>{activeRoom.name}<span>{activeRoom.english}</span></h1>
            </div>
            <div className="canvas-tools">
              <div className="view-switch" role="group" aria-label="视图模式">
                <button className={viewMode === "3d" ? "selected" : ""} type="button" aria-pressed={viewMode === "3d"} onClick={() => setViewMode("3d")}><Move3D aria-hidden="true" /> 3D视图</button>
                <button className={viewMode === "plan" ? "selected" : ""} type="button" aria-pressed={viewMode === "plan"} onClick={() => setViewMode("plan")}><Grid2X2 aria-hidden="true" /> 2D网格</button>
                <button className={viewMode === "wireframe" ? "selected" : ""} type="button" aria-pressed={viewMode === "wireframe"} onClick={() => setViewMode("wireframe")}><Grid2X2 aria-hidden="true" /> 3D线框</button>
              </div>
              <button className="neo-icon-button canvas-icon-button" type="button" aria-label="重置视角" onClick={() => setViewMode("3d")}><RotateCcw aria-hidden="true" /></button>
            </div>
          </div>

          <div className="scene-card">
            <RoomScene activeRoom={activeRoom} viewMode={viewMode} lightsOn={lightsOn} brightness={brightness} ambience={ambience} accentColor={finishColor} />
            <div className="scene-badge"><span className="live-indicator" /> 交互式空间预览</div>
            <div className="scene-caption"><span>{activeRoom.name} · {activeRoom.area}㎡</span><span>拖动旋转 <i /> 滚轮缩放</span></div>
            <button className={`neo-icon-button scene-light-button${lightsOn ? " light-active" : ""}`} type="button" aria-label={lightsOn ? "关闭场景灯光" : "开启场景灯光"} aria-pressed={lightsOn} onClick={() => setLightsOn((on) => !on)}><Lightbulb aria-hidden="true" /></button>
          </div>

          <div className="room-strip-header">
            <div><span className="section-kicker">空间清单</span><span className="room-count">{roomDefinitions.length} 个房间</span></div>
            <button className="text-action" type="button" onClick={() => setViewMode("whole")}><Compass aria-hidden="true" /> 查看全屋</button>
          </div>
          <nav className="room-strip" aria-label="空间清单">
            {roomDefinitions.map((room, index) => (
              <button key={room.id} className={`room-tile${room.id === activeRoom.id ? " is-selected" : ""}`} type="button" aria-pressed={room.id === activeRoom.id} onClick={() => chooseRoom(room)}>
                <span className={`room-thumb thumb-${room.id}`} aria-hidden="true"><span /><span /><span /></span>
                <span className="room-tile-copy"><span className="room-index">0{index + 1}</span><strong>{room.name}</strong><span>{room.area}㎡</span></span>
              </button>
            ))}
          </nav>
        </section>

        <aside className="inspector" aria-label="设计参数">
          <div className="inspector-heading">
            <div><span className="section-kicker">设计面板</span><h2>{panelMode === "room" ? "房间属性" : panelMode === "materials" ? "材质搭配" : "灯光氛围"}</h2></div>
            <Dialog>
              <DialogTrigger asChild>
                <button className="neo-icon-button inspector-more" type="button" aria-label="更多设计选项"><Sparkles aria-hidden="true" /></button>
              </DialogTrigger>
              <DialogContent className="design-options-dialog" overlayClassName="design-options-overlay">
                <DialogHeader className="design-options-header">
                  <span className="section-kicker">快速搭配</span>
                  <DialogTitle>更多设计选项</DialogTitle>
                  <DialogDescription>为{activeRoom.name}应用一组协调的材质与灯光。</DialogDescription>
                </DialogHeader>
                <div className="design-preset-list" role="group" aria-label="快速设计方案">
                  {designPresets.map((preset) => (
                    <DialogClose asChild key={preset.name}>
                      <button
                        className={`design-preset-card${selectedFinish === preset.finishIndex ? " is-selected" : ""}`}
                        type="button"
                        aria-pressed={selectedFinish === preset.finishIndex}
                        onClick={() => {
                          setFinishByRoom((current) => ({ ...current, [activeRoom.id]: preset.finishIndex }))
                          setBrightness(preset.brightness)
                          setAmbience(preset.ambience)
                          setLightsOn(true)
                          setSaved(false)
                          announce(`已应用${preset.name}方案`)
                        }}
                      >
                        <span className="design-preset-swatch" style={{ background: preset.swatch }} aria-hidden="true" />
                        <span className="design-preset-copy"><strong>{preset.name}</strong><small>{preset.detail}</small></span>
                        <span className="design-preset-check" aria-hidden="true">{selectedFinish === preset.finishIndex && <Check />}</span>
                      </button>
                    </DialogClose>
                  ))}
                </div>
                <p className="design-options-note">应用后仍可在材质与灯光面板中单独微调。</p>
              </DialogContent>
            </Dialog>
          </div>

          <div className="property-room-card">
            <div className="property-room-icon"><Sofa aria-hidden="true" /></div>
            <div className="property-room-copy"><strong>{activeRoom.name}</strong><span>{activeRoom.english}</span></div>
            <button className="property-menu" type="button" aria-label="房间选项" onClick={() => announce(`${activeRoom.name}设置`)}><ChevronDown aria-hidden="true" /></button>
          </div>

          {panelMode === "room" && (
            <div className="inspector-content">
              <section className="property-section">
                <div className="property-section-title"><span>空间信息</span><button type="button" className="edit-link" onClick={() => announce("空间尺寸可在平面图中编辑")}>编辑</button></div>
                <div className="dimension-grid">
                  <div className="dimension-cell"><span>使用面积</span><strong>{activeRoom.area}<small>㎡</small></strong></div>
                  <div className="dimension-cell"><span>层高</span><strong>2.80<small>m</small></strong></div>
                  <div className="dimension-cell"><span>空间编号</span><strong>{String(roomDefinitions.indexOf(activeRoom) + 1).padStart(2, "0")}<small>/ 08</small></strong></div>
                </div>
              </section>
              <section className="property-section">
                <div className="property-section-title"><span>地面材质</span><button type="button" className="edit-link" onClick={() => setPanelMode("materials")}>更换</button></div>
                <button className="material-preview" type="button" onClick={() => setPanelMode("materials")}>
                  <span className="material-grain" style={{ backgroundColor: finishColor }} aria-hidden="true" />
                  <span><strong>{selectedFinish === 1 ? "暖灰石材" : selectedFinish === 2 ? "烟熏橡木" : activeRoom.flooring}</strong><small>哑光饰面 · 自然纹理</small></span>
                  <ChevronDown aria-hidden="true" />
                </button>
              </section>
              <section className="property-section">
                <div className="property-section-title"><span>空间色调</span><span className="subtle-value">暖自然</span></div>
                <div className="color-swatches" role="group" aria-label="空间地面颜色">
                  {activeRoom.palette.map((color, index) => <button key={color} className={`color-swatch${selectedFinish === index ? " chosen" : ""}`} type="button" style={{ backgroundColor: color }} aria-label={`选择色板 ${index + 1}`} aria-pressed={selectedFinish === index} onClick={() => { setFinishByRoom((current) => ({ ...current, [activeRoom.id]: index })); setSaved(false) }}>{selectedFinish === index && <Check aria-hidden="true" />}</button>)}
                  <button className="add-swatch" type="button" aria-label="添加自定义颜色" onClick={() => announce("自定义色板功能即将推出")}>+</button>
                </div>
              </section>
              <section className="tip-card"><Sparkles aria-hidden="true" /><p><strong>设计灵感</strong><span>浅木色与柔和织物搭配，让空间更显温暖通透。</span></p></section>
            </div>
          )}

          {panelMode === "materials" && (
            <div className="inspector-content">
              <section className="property-section">
                <div className="property-section-title"><span>精选地面材质</span><span className="subtle-value">{activeRoom.name}</span></div>
                <div className="finish-list">
                  {activeRoom.palette.map((color, index) => (
                    <button key={color} className={`finish-card${selectedFinish === index ? " is-chosen" : ""}`} type="button" aria-pressed={selectedFinish === index} onClick={() => { setFinishByRoom((current) => ({ ...current, [activeRoom.id]: index })); setSaved(false) }}>
                      <span className="finish-texture" style={{ backgroundColor: color }} aria-hidden="true"><span /></span>
                      <span className="finish-info"><strong>{finishLabels[index]}</strong><small>{index === 1 ? "天然石材 · 柔雾肌理" : index === 2 ? "深色木皮 · 沉稳细腻" : "FSC认证 · 自然木纹"}</small></span>
                      <span className="finish-check">{selectedFinish === index && <Check aria-hidden="true" />}</span>
                    </button>
                  ))}
                </div>
              </section>
              <section className="property-section finish-details"><div className="property-section-title"><span>表面处理</span><span className="subtle-value">哑光</span></div><p>低反射率涂层，呈现木材细腻纹理，日常清洁与维护更轻松。</p><div className="finish-metrics"><span>耐磨等级<strong>AC4</strong></span><span>环保等级<strong>E0</strong></span></div></section>
            </div>
          )}

          {panelMode === "lighting" && (
            <div className="inspector-content">
              <section className="property-section">
                <div className="property-section-title"><span>整体灯光</span><button className={`soft-switch${lightsOn ? " is-on" : ""}`} type="button" role="switch" aria-checked={lightsOn} aria-label="切换全屋灯光" onClick={() => setLightsOn((on) => !on)}><span /></button></div>
                <div className="light-preview"><Sun aria-hidden="true" /><div><strong>{lightsOn ? "日光 · 暖白" : "自然采光"}</strong><span>{lightsOn ? "色温 3200K" : "室内灯光已关闭"}</span></div></div>
              </section>
              <section className="property-section">
                <div className="property-section-title"><span>照明方案</span><span className="subtle-value">3 种模式</span></div>
                <div className="lighting-modes" role="group" aria-label="照明方案">
                  {["日常", "阅读", "休憩"].map((mode, index) => <button key={mode} type="button" className={`lighting-mode${index === 0 ? " active" : ""}`} onClick={() => { setLightsOn(true); announce(`已切换为${mode}照明`) }}><span className={`mode-icon mode-${index}`}><Sun aria-hidden="true" /></span>{mode}</button>)}
                </div>
              </section>
              <section className="property-section"><div className="property-section-title"><span>房间灯光</span><span className="subtle-value">当前空间</span></div><div className="light-slider-row"><span>主灯亮度</span><input aria-label="主灯亮度" type="range" min="0" max="100" value={brightness} onChange={(event) => { setBrightness(Number(event.target.value)); setLightsOn(true) }} /></div><div className="light-slider-row"><span>氛围光</span><input aria-label="氛围光强度" type="range" min="0" max="100" value={ambience} onChange={(event) => { setAmbience(Number(event.target.value)); setLightsOn(true) }} /></div></section>
              <section className="tip-card"><Lightbulb aria-hidden="true" /><p><strong>灯光建议</strong><span>客厅使用 3000K 暖白光，搭配落地灯营造层次。</span></p></section>
            </div>
          )}

          <div className="inspector-footer">
            <button className="neo-button save-button" type="button" onClick={() => { setSaved(true); announce("设计方案已保存") }}><Check aria-hidden="true" /> 保存空间方案</button>
            <span>最近编辑 · 刚刚</span>
          </div>
        </aside>
      </div>
      {notice && <div className="studio-notice" role="status">{notice}</div>}
    </main>
  )
}
