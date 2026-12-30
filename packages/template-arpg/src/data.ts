/** ******************************** 数据管理器 ******************************** */

/** 定义运行时扩展 */
function definePlugin(definition: RuntimePluginDefinition): RuntimePluginDefinition {
  Object.defineProperty(definition, '__yamiRuntimePlugin', { value: true })
  return definition
}
;(globalThis as any).definePlugin = definePlugin

function readStoredZip(buffer: ArrayBuffer): HashMap<Uint8Array> {
  const bytes = new Uint8Array(buffer)
  const view = new DataView(buffer)
  let end = -1
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      end = i
      break
    }
  }
  if (end < 0) throw new Error('invalid zip: missing central directory')
  const count = view.getUint16(end + 10, true)
  let cursor = view.getUint32(end + 16, true)
  const entries: HashMap<Uint8Array> = {}
  const decoder = new TextDecoder()
  for (let index = 0; index < count; index++) {
    if (view.getUint32(cursor, true) !== 0x02014b50) {
      throw new Error('invalid zip: bad central directory entry')
    }
    const method = view.getUint16(cursor + 10, true)
    const compressedSize = view.getUint32(cursor + 20, true)
    const nameLength = view.getUint16(cursor + 28, true)
    const extraLength = view.getUint16(cursor + 30, true)
    const commentLength = view.getUint16(cursor + 32, true)
    const localOffset = view.getUint32(cursor + 42, true)
    const name = decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength))
    const localNameLength = view.getUint16(localOffset + 26, true)
    const localExtraLength = view.getUint16(localOffset + 28, true)
    const dataStart = localOffset + 30 + localNameLength + localExtraLength
    if (method !== 0) throw new Error(`unsupported zip compression method ${method}`)
    entries[name] = bytes.slice(dataStart, dataStart + compressedSize)
    cursor += 46 + nameLength + extraLength + commentLength
  }
  return entries
}

async function sha256Hex(data: Uint8Array | ArrayBuffer): Promise<string> {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data)
  const subtle = globalThis.crypto?.subtle
  if (!subtle) return ''
  const digest = await subtle.digest('SHA-256', bytes as unknown as BufferSource)
  return Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, '0')).join('')
}

async function importExtensionModule(code: string): Promise<{ default?: unknown }> {
  const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))
  try {
    return await import(/* @vite-ignore */ url)
  } finally {
    URL.revokeObjectURL(url)
  }
}

function defaultScriptParameterValue(
  type: string,
  options?: Array<boolean | number | string>,
): unknown {
  switch (type) {
    case 'boolean':
      return false
    case 'number':
    case 'variable-number':
      return 0
    case 'number[]':
    case 'string[]':
    case 'option[]':
    case 'param-list':
    case 'repeatable-group':
      return []
    case 'color':
      return 'ffffffff'
    case 'option':
      return options?.[0] ?? ''
    default:
      return ''
  }
}

/** 创建运行时扩展脚本构造函数 */
function createRuntimeScriptConstructor(definition: RuntimePluginDefinition): any {
  class RuntimeExtensionScript {
    private __owner: any
    private __activated: boolean = false
    private __implementation: RuntimeScriptImplementation | null = null

    constructor(owner: any) {
      this.__owner = owner
    }

    public __activateRuntimePlugin(): void {
      if (this.__activated) return
      this.__activated = true
      const ctx: RuntimePluginContext = {
        name: definition.name,
        owner: this.__owner,
        register: (point, implementation) => {
          if (point !== 'script') {
            throw new Error(`[yami] runtime plugin "${definition.name}" registered unsupported point "${point}"`)
          }
          this.__implementation = implementation
        }
      }
      definition.activate(ctx)
      const implementation = this.__implementation
      if (!implementation) {
        throw new Error(`[yami] runtime plugin "${definition.name}" did not register a script`)
      }
      for (const key of Object.keys(implementation)) {
        if (key === 'setup') continue
        if (!(key in this)) {
          ;(this as any)[key] = implementation[key]
        }
      }
      if (typeof implementation.setup === 'function') {
        implementation.setup.call(this, this.__owner)
      }
    }
  }
  Object.defineProperty(RuntimeExtensionScript, 'name', {
    value: definition.name,
    configurable: true
  })
  return RuntimeExtensionScript
}

let Data = new class DataManager {
  /** 文件元数据清单 */
  public manifest!: Manifest
  /** {ID:角色文件}映射表 */
  public actors!: HashMap<ActorFile>
  /** {ID:技能文件}映射表 */
  public skills!: HashMap<SkillFile>
  /** {ID:触发器文件}映射表 */
  public triggers!: HashMap<TriggerFile>
  /** {ID:物品文件}映射表 */
  public items!: HashMap<ItemFile>
  /** {ID:装备文件}映射表 */
  public equipments!: HashMap<EquipmentFile>
  /** {ID:状态文件}映射表 */
  public states!: HashMap<StateFile>
  /** {ID:事件文件}映射表 */
  public events?: HashMap<EventFile>
  /** {类名:脚本文件构造函数}映射表 */
  public scripts!: HashMap<ScriptWrap>
  /** {ID:过渡曲线}映射表 */
  public easings!: HashMap<EasingData>
  /** 队伍文件数据 */
  public teams!: TeamsFile
  /** 自动图块模板文件 */
  public autotiles!: HashMap<AutoTileTemplate>
  /** 变量文件数据 */
  public variables?: VariablesFile
  /** 属性文件数据 */
  public attribute?: AttributeFile
  /** 枚举文件数据 */
  public enumeration?: EnumerationFile
  /** 本地化文件数据 */
  public localization!: LocalizationFile
  /** 插件文件数据 */
  public plugins!: PluginsFile
  /** 自定义指令文件数据 */
  public commands!: CommandsFile
  /** 扩展运行时清单 */
  public runtimeExtensions: RuntimeExtensionsFile = {
    schemaVersion: 2,
    plugins: [],
    commands: [],
    commandGroups: [],
    scripts: [],
  }
  public extensions: ExtensionsFile = {
    schemaVersion: 1,
    packages: [],
  }
  private runtimeDefinitions: HashMap<RuntimePluginDefinition> = {}
  /** {ID:扩展贡献}映射表 */
  private extensionMap: HashMap<RuntimeExtensionContribution> = {}
  /** 项目配置文件 */
  public config!: ConfigFile
  /** {ID:场景文件}映射表 */
  public scenes!: HashMap<SceneFile>
  /** {ID:界面文件}映射表 */
  public ui!: HashMap<UIFile>
  /** {ID:动画文件}映射表 */
  public animations!: HashMap<AnimationFile>
  /** {ID:粒子文件}映射表 */
  public particles!: HashMap<ParticleFile>
  /** {ID:图块文件}映射表 */
  public tilesets!: HashMap<TileFile>
  /** 全局存档数据 */
  public globalData!: GlobalSaveData
  /** 文件名包含的GUID正则表达式 */
  private fileGuidRegExp: RegExp = /[./]([0-9a-f]{16})\.\S+$/
  /** 脚本编译后输出目录 */
  private tsOutDir: string = ''
  /** 存档文件目录 */
  public saveDir: string = ''

  /**
   * 初始化数据管理器
   */
  public async initialize(): Promise<void> {
    // 侦听窗口关闭前事件
    Game.on('quit', () => {
      this.saveGlobalData()
    })

    // 加载配置文件和存档路径
    await this.loadConfig()
    await Promise.all([
      this.loadTSConfig(),
      this.loadSaveDirPath(),
    ])

    // 加载数据文件
    await Promise.all([
      this.loadMeta(),
      this.loadRuntimeExtensions(),
      this.loadFile('attribute'),
      this.loadFile('enumeration'),
      this.loadFile('localization'),
      this.loadFile('easings'),
      this.loadFile('teams'),
      this.loadFile('autotiles'),
      this.loadFile('variables'),
    ])
    await Promise.all([
      this.loadScripts(),
      this.loadObjects(),
      this.loadGlobalData(),
    ])
    this.createAutotileMap()
    this.createEasingMap()
  }

  /**
   * 加载文件的元数据清单
   */
  public async loadMeta(): Promise<void> {
    const path = 'Data/manifest.json'
    return Loader.get({
      path: path,
      type: 'json',
    }).then(
      data => {
        if (!data) {
          throw new SyntaxError(path)
        }
        return this.manifest = data as Manifest
      }
    ).then(manifest => {
      // 创建GUID->元数据映射表
      const guidMap: HashMap<FileMeta> = {}
      const pathMap: HashMap<FileMeta> = {}
      Object.defineProperty(manifest, 'guidMap', {value: guidMap})
      Object.defineProperty(manifest, 'pathMap', {value: pathMap})
      for (const [key, group] of Object.entries(manifest)) {
        switch (key) {
          case 'images':
          case 'audio':
          case 'videos':
          case 'fonts':
          case 'script':
          case 'others':
            // 处理异步资产文件的元数据
            for (const meta of group as Array<FileMeta>) {
              meta.guid = this.parseGUID(meta)
              guidMap[meta.guid] = meta
              pathMap[meta.path] = meta
            }
            break
          default:
            if (!this.config.deployed && Array.isArray(group)) {
              // 处理同步资产文件的元数据
              for (const meta of group as Array<FileMeta>) {
                meta.guid = this.parseGUID(meta)
              }
            }
            break
        }
      }
    })
  }

  /** 加载各种对象数据文件 */
  private async loadObjects(): Promise<void> {
    const {manifest} = this
    const idDescriptor = {writable: true, value: ''}
    const pathDescriptor = {writable: true, value: ''}
    const filenameDescriptor = {writable: true, value: ''}
    const idAndPathDescriptors = {
      id: idDescriptor,
      path: pathDescriptor,
    }
    if (this.config.deployed) {
      // 加载已打包的数据
      for (const key of [
        'scenes',
        'actors',
        'skills',
        'triggers',
        'items',
        'equipments',
        'states',
        'events',
        'ui',
        'animations',
        'particles',
        'tilesets',
      ] as Array<PackedMetaListKey>) {
        const group = manifest[key]
        for (const [guid, data] of Object.entries(group)) {
          idDescriptor.value = guid
          pathDescriptor.value = `File.${guid}`
          Object.defineProperties(data, idAndPathDescriptors)
        }
        if (key in this) {
          this[key] = group as HashMap<any>
        }
      }
    } else {
      // 加载未打包的数据
      const fileDescriptor: any = {
        path: '',
        type: 'json',
      }
      const table: Array<[PackedMetaListKey, any, any]> = [
        ['scenes',     {}, null],
        ['actors',     {}, null],
        ['skills',     {}, null],
        ['triggers',   {}, null],
        ['items',      {}, null],
        ['equipments', {}, null],
        ['states',     {}, null],
        ['events',     {}, null],
        ['ui',         {}, null],
        ['animations', {}, null],
        ['particles',  {}, null],
        ['tilesets',   {}, null],
      ]
      // 加载所有对象
      for (const row of table) {
        const key = row[0]
        const group = manifest[key]
        const length = group.length
        const promises = new Array(length)
        for (let i = 0; i < length; i++) {
          fileDescriptor.path = group[i].path
          promises[i] = Loader.get(fileDescriptor)
        }
        row[2] = {group, promises}
      }
      // 等待加载完成并设置ID
      for (const row of table) {
        const key = row[0]
        const map = row[1]
        const {group, promises} = row[2]
        const length = group.length
        for (let i = 0; i < length; i++) {
          const meta = group[i]
          try {
            const data = await promises[i]
            const id = meta.guid
            idDescriptor.value = id
            pathDescriptor.value = meta.path
            Object.defineProperties(data, idAndPathDescriptors)
            map[id] = data
          } catch (error: any) {
            console.warn(`Failed to read file: ${error.message}`)
          }
        }
        this[key] = map
      }
      // 提取技能|物品|装备的文件名(用于排序)
      const guidAndExt = /\.[0-9a-f]{16}\.\S+$/
      for (const key of ['skills', 'items', 'equipments'] as Array<PackedMetaListKey>) {
        const dataMap = this[key]
        for (const {guid, path} of manifest[key]) {
          const item = dataMap![guid]
          if (item !== undefined) {
            const index = path.lastIndexOf('/') + 1
            filenameDescriptor.value = path.slice(index).replace(guidAndExt, '')
            Object.defineProperty(item, 'filename', filenameDescriptor)
          }
        }
      }
    }
    this.precompile()
  }

  /** 预编译对象数据 */
  private async precompile(): Promise<void> {
    await (this.attribute as any)
    await (this.enumeration as any)
    Attribute.initialize()
    Enum.initialize()
    this.precompileScenes()
    this.precompileActors()
    this.precompileSkills()
    this.precompileTriggers()
    this.precompileItems()
    this.precompileEquipments()
    this.precompileStates()
    this.precompileAnimations()
  }

  /** 遍历继承父级数据 */
  private inheritForEach<T extends {parent?: T}>(files: Array<T>, handler: (file: T) => void): void {
    const flags: Set<T> = new Set()
    while (files.length !== 0) {
      let i = files.length
      while (--i >= 0) {
        const file = files[i]
        const parent = file.parent
        if (parent === undefined) {
          files.splice(i, 1)
          flags.add(file)
          continue
        }
        if (flags.has(parent)) {
          handler(file)
          files.splice(i, 1)
          flags.add(file)
          continue
        }
      }
    }
  }

  /** 通过关键属性合并列表数据 */
  private mergeArrayByProperty(a: Array<any>, b: Array<any>, key: string): void {
    const map: HashMap<boolean> = {}
    for (const item of a) {
      const id = item[key]
      map[id] = true
    }
    for (const item of b) {
      const id = item[key]
      if (id in map) continue
      map[id] = true
      a.push(item)
    }
  }

  /** 预编译场景数据 */
  private precompileScenes(): void {
    for (const scene of Object.values(this.scenes) as Array<SceneFile>) {
      this.compileEvents(scene, scene.path)
    }
  }

  /** 预编译角色数据 */
  private precompileActors(): void {
    const actors = Object.values(this.actors) as Array<ActorFile>
    for (const actor of actors) {
      actor.idleMotion = Enum.getValue(actor.idleMotion)
      actor.moveMotion = Enum.getValue(actor.moveMotion)
      this.compileEvents(actor, actor.path)
      this.setParentActor(actor)
    }
    this.inheritForEach(actors, this.inheritActor)
  }

  /** 设置父级角色的引用 */
  private setParentActor(actor: ActorFile): void {
    if (actor.inherit !== '' && actor.inherit !== actor.id) {
      const parent = Data.actors[actor.inherit]
      if (parent !== undefined) {
        actor.parent = parent
      }
    }
  }

  /** 继承父级角色的数据 */
  private inheritActor(actor: ActorFile): void {
    if (actor.parent) {
      Data.mergeArrayByProperty(actor.attributes, actor.parent.attributes, 'key')
      Data.mergeArrayByProperty(actor.skills, actor.parent.skills, 'id')
      Data.mergeArrayByProperty(actor.equipments, actor.parent.equipments, 'slot')
      actor.inventory = actor.parent.inventory.concat(actor.inventory)
      Object.setPrototypeOf(actor.events, actor.parent.events)
      Data.mergeScripts(actor.scripts, actor.parent.scripts)
    }
  }

  /** 过滤重复脚本 */
  public filterScripts(scripts: Array<ScriptData>): void {
    const flags: HashMap<true> = {}
    for (let i = scripts.length - 1; i >= 0; i--) {
      const script = scripts[i]
      if (!flags[script.id]) {
        flags[script.id] = true
      } else {
        scripts.splice(i, 1)
      }
    }
  }

  /** 合并脚本列表 */
  public mergeScripts(childScripts: Array<ScriptData>, parentScripts: Array<ScriptData>): void {
    const flags: HashMap<true> = {}
    for (let i = childScripts.length - 1; i >= 0; i--) {
      const script = childScripts[i]
      if (!flags[script.id]) {
        flags[script.id] = true
      } else {
        childScripts.splice(i, 1)
      }
    }
    for (let i = parentScripts.length - 1; i >= 0; i--) {
      const script = parentScripts[i]
      if (!flags[script.id]) {
        flags[script.id] = true
        childScripts.unshift(script)
      }
    }
  }

  /** 预编译技能数据 */
  private precompileSkills(): void {
    const skills = Object.values(this.skills) as Array<SkillFile>
    for (const skill of skills) {
      this.compileEvents(skill, skill.path)
      this.setParentSkill(skill)
    }
    this.inheritForEach(skills, this.inheritSkill)
  }

  /** 设置父级技能的引用 */
  private setParentSkill(skill: SkillFile): void {
    if (skill.inherit !== '' && skill.inherit !== skill.id) {
      const parent = Data.skills[skill.inherit]
      if (parent !== undefined) {
        skill.parent = parent
      }
    }
  }

  /** 继承父级技能的数据 */
  private inheritSkill(skill: SkillFile): void {
    if (skill.parent) {
      Data.mergeArrayByProperty(skill.attributes, skill.parent.attributes, 'key')
      Object.setPrototypeOf(skill.events, skill.parent.events)
      Data.mergeScripts(skill.scripts, skill.parent.scripts)
    }
  }

  /** 预编译触发器数据 */
  private precompileTriggers(): void {
    const triggers = Object.values(this.triggers) as Array<TriggerFile>
    for (const trigger of triggers) {
      trigger.motion = Enum.getValue(trigger.motion)
      this.compileEvents(trigger, trigger.path)
      this.setParentTrigger(trigger)
    }
    this.inheritForEach(triggers, this.inheritTrigger)
  }

  /** 设置父级触发器的引用 */
  private setParentTrigger(trigger: TriggerFile): void {
    if (trigger.inherit !== '' && trigger.inherit !== trigger.id) {
      const parent = Data.triggers[trigger.inherit]
      if (parent !== undefined) {
        trigger.parent = parent
      }
    }
  }

  /** 继承父级触发器的数据 */
  private inheritTrigger(trigger: TriggerFile): void {
    if (trigger.parent) {
      Object.setPrototypeOf(trigger.events, trigger.parent.events)
      Data.mergeScripts(trigger.scripts, trigger.parent.scripts)
    }
  }

  /** 预编译物品数据 */
  private precompileItems(): void {
    const items = Object.values(this.items) as Array<ItemFile>
    for (const item of items) {
      this.compileEvents(item, item.path)
      this.setParentItem(item)
    }
    this.inheritForEach(items, this.inheritItem)
    // 重新获取物品列表，生成属性表
    for (const item of Object.values(this.items) as Array<ItemFile>) {
      const attributes = item.attributes as unknown as Array<InitialAttribute>
      Attribute.loadEntries(
        item.attributes = {},
        attributes,
      )
    }
  }

  /** 设置父级物品的引用 */
  private setParentItem(item: ItemFile): void {
    if (item.inherit !== '' && item.inherit !== item.id) {
      const parent = Data.items[item.inherit]
      if (parent !== undefined) {
        item.parent = parent
      }
    }
  }

  /** 继承父级物品的数据 */
  private inheritItem(item: ItemFile): void {
    if (item.parent) {
      Data.mergeArrayByProperty(item.attributes as any, item.parent.attributes as any, 'key')
      Object.setPrototypeOf(item.events, item.parent.events)
      Data.mergeScripts(item.scripts, item.parent.scripts)
    }
  }

  /** 预编译装备数据 */
  private precompileEquipments(): void {
    const equipments = Object.values(this.equipments) as Array<EquipmentFile>
    for (const equipment of equipments) {
      this.compileEvents(equipment, equipment.path)
      this.setParentEquipment(equipment)
    }
    this.inheritForEach(equipments, this.inheritEquipment)
  }

  /** 设置父级装备的引用 */
  private setParentEquipment(equipment: EquipmentFile): void {
    if (equipment.inherit !== '' && equipment.inherit !== equipment.id) {
      const parent = Data.equipments[equipment.inherit]
      if (parent !== undefined) {
        equipment.parent = parent
      }
    }
  }

  /** 继承父级装备的数据 */
  private inheritEquipment(equipment: EquipmentFile): void {
    if (equipment.parent) {
      Data.mergeArrayByProperty(equipment.attributes, equipment.parent.attributes, 'key')
      Object.setPrototypeOf(equipment.events, equipment.parent.events)
      Data.mergeScripts(equipment.scripts, equipment.parent.scripts)
    }
  }

  /** 预编译状态数据 */
  private precompileStates(): void {
    const states = Object.values(this.states) as Array<StateFile>
    for (const state of states) {
      this.compileEvents(state, state.path)
      this.setParentState(state)
    }
    this.inheritForEach(states, this.inheritState)
  }

  /** 设置父级状态的引用 */
  private setParentState(state: StateFile): void {
    if (state.inherit !== '' && state.inherit !== state.id) {
      const parent = Data.states[state.inherit]
      if (parent !== undefined) {
        state.parent = parent
      }
    }
  }

  /** 继承父级状态的数据 */
  private inheritState(state: StateFile): void {
    if (state.parent) {
      Data.mergeArrayByProperty(state.attributes, state.parent.attributes, 'key')
      Object.setPrototypeOf(state.events, state.parent.events)
      Data.mergeScripts(state.scripts, state.parent.scripts)
    }
  }

  /** 预编译动画数据 */
  private precompileAnimations(): void {
    // 计算动画当前动作的帧数
    const calculateLength = (layers: Array<AnimationLayer>, length: number) => {
      // 遍历所有图层的尾帧，获取最大长度
      for (const layer of layers) {
        const frames = layer.frames
        const frame = frames[frames.length - 1]
        if (frame !== undefined) {
          length = Math.max(length, frame.end)
        }
        if (layer.class === 'joint') {
          length = calculateLength(layer.children, length)
        }
      }
      return length
    }
    for (const animation of Object.values(this.animations) as Array<AnimationFile>) {
      // 加载动作哈希表
      const motionMap: HashMap<AnimationMotionData> = {}
      for (const motion of animation.motions as unknown as Array<AnimationMotionData>) {
        // 设置动作名称
        motion.name = Enum.get(motion.id)?.value ?? motion.id
        // 添加当前动作的方向映射列表
        motion.dirList = AnimationPlayer.dirListMap[motion.mode]
        // 计算当前动作的动画帧数和循环起始位置
        for (const dirCase of motion.dirCases) {
          const length = calculateLength(dirCase.layers, 0)
          const lastFrame = length - 1
          dirCase.loopStart = motion.loop ? Math.min(motion.loopStart, lastFrame) : 0
          dirCase.length = motion.skip && dirCase.loopStart < lastFrame ? lastFrame : length
        }
        // 添加动作到映射表中
        motionMap[motion.name] = motion
      }
      // 加载精灵哈希表
      const spriteMap: HashMap<AnimationSpriteData> = {}
      const imageMap: HashMap<string> = {}
      // 使用精灵数组生成精灵和图像哈希表
      for (const sprite of animation.sprites as unknown as Array<AnimationSpriteData>) {
        spriteMap[sprite.id] = sprite
        imageMap[sprite.id] = sprite.image
      }
      // 将动作列表替换为{名称:动作数据}映射表
      animation.motions = motionMap
      // 将精灵列表替换为{精灵ID:精灵图数据}映射表
      animation.sprites = spriteMap
      // 添加{精灵ID:图像ID}映射表
      animation.images = imageMap
    }
  }

  /** 加载脚本文件(动态导入模块) */
  private async loadScripts(): Promise<void> {
    this.remapScripts()
    this.createExtensionMap()
    const promises: Array<LoadingScriptPromise> = []
    const scripts: HashMap<ScriptWrap> = this.scripts = {}
    // 动态导入所有脚本文件
    for (const meta of this.manifest.script) {
      const promise = import(`../../${meta.path}`) as LoadingScriptPromise
      promise.meta = meta
      promises.push(promise)
    }
    for (const promise of promises) {
      try {
        // 等待导入完成，获取扩展定义
        const module = await promise
        const candidate = module.default
        if (
          !candidate ||
          typeof candidate !== 'object' ||
          candidate.__yamiRuntimePlugin !== true ||
          typeof candidate.activate !== 'function'
        ) {
          throw new Error(
            `[yami] runtime script "${promise.meta.path}" must use definePlugin()`
          )
        }
        const {meta} = promise
        const constructor = createRuntimeScriptConstructor(candidate)
        constructor.guid = meta.guid
        scripts[meta.guid] = {
          constructor: constructor,
          parameters: this.getScriptParameters(meta.guid),
        }
      } catch (error) {
        console.error(error)
      }
    }
    for (const id in this.runtimeDefinitions) {
      try {
        const definition = this.runtimeDefinitions[id]
        if (!definition) continue
        const constructor = createRuntimeScriptConstructor(definition)
        constructor.guid = id
        scripts[id] = {
          constructor: constructor,
          parameters: this.getScriptParameters(id),
        }
      } catch (error) {
        console.error(error)
      }
    }
  }

  /** 创建扩展贡献映射表 */
  private createExtensionMap(): void {
    const map: HashMap<RuntimeExtensionContribution> = {}
    const extensions = this.runtimeExtensions
    if (extensions) {
      for (const list of [
        extensions.plugins,
        extensions.commands,
        extensions.scripts,
        extensions.commandGroups ?? [],
      ]) {
        if (!Array.isArray(list)) continue
        for (const contribution of list) {
          if (contribution && typeof contribution.id === 'string') {
            map[contribution.id] = contribution
          }
        }
      }
    }
    this.extensionMap = map
  }

  /** 加载扩展运行时清单 */
  private async loadRuntimeExtensions(): Promise<void> {
    let file: ExtensionsFile = { schemaVersion: 1, packages: [] }
    try {
      const data = await Loader.get({
        path: 'Data/extensions.json',
        type: 'json',
      })
      if (data && typeof data === 'object') {
        file = data as ExtensionsFile
      }
    } catch (error) {
      console.warn(error)
    }
    this.extensions = file
    const extensions: RuntimeExtensionsFile = {
      schemaVersion: 2,
      plugins: [],
      commands: [],
      commandGroups: [],
      scripts: [],
    }
    const plugins: PluginsFile = []
    const commands: Array<Record<string, unknown>> = []
    const definitions: HashMap<RuntimePluginDefinition> = {}
    const decoder = new TextDecoder()
    for (const pkg of Array.isArray(file.packages) ? file.packages : []) {
      if (!pkg || typeof pkg !== 'object' || pkg.enabled === false) continue
      if (typeof pkg.file !== 'string' || pkg.file.length === 0) continue
      try {
        const buffer = (await Loader.get({
          path: `extensions/${pkg.file}`,
          type: 'arraybuffer',
        })) as ArrayBuffer
        const files = readStoredZip(buffer)
        const manifestBytes = files['manifest.json']
        if (!manifestBytes) throw new Error('missing manifest.json')
        const manifest = JSON.parse(decoder.decode(manifestBytes)) as {
          manifestVersion?: number
          id?: string
          template?: string
          entries?: Record<string, string | undefined>
          contributes?: Record<string, unknown>
        }
        if (manifest.manifestVersion !== 3) throw new Error('unsupported manifestVersion')
        if (pkg.sha256) {
          const digest = await sha256Hex(buffer)
          if (digest && digest !== pkg.sha256) throw new Error('sha256 mismatch')
        }
        const integrityBytes = files['integrity.json']
        if (integrityBytes) {
          const integrity = JSON.parse(decoder.decode(integrityBytes)) as {
            files?: Record<string, string>
          }
          for (const [name, expected] of Object.entries(integrity.files ?? {})) {
            if (name === 'integrity.json' || name === 'signature.json') continue
            const entry = files[name]
            if (!entry) throw new Error(`missing file ${name}`)
            const digest = await sha256Hex(entry)
            if (digest && digest !== expected) throw new Error(`hash mismatch ${name}`)
          }
        }
        const runtimeEntry = manifest.entries?.runtime
        if (runtimeEntry) {
          const runtimeBytes = files[runtimeEntry.replace(/^\.\//, '')]
          if (!runtimeBytes) throw new Error('missing runtime entry')
          const registered: HashMap<RuntimePluginDefinition> = {}
          const runtimeApi = {
            register(id: string, definition: RuntimePluginDefinition): void {
              if (typeof id === 'string' && id.length > 0 && definition) {
                registered[id] = definition
              }
            },
          }
          const module = await importExtensionModule(decoder.decode(runtimeBytes))
          if (typeof module.default !== 'function') {
            throw new Error('runtime entry must export default activate(runtime)')
          }
          await (module.default as (runtime: typeof runtimeApi) => unknown)(runtimeApi)
          for (const id in registered) definitions[id] = registered[id]
        }
        const contributes = manifest.contributes ?? {}
        const pluginId = manifest.id ?? pkg.id
        const template = manifest.template
        const annotate = (raw: unknown): RuntimeExtensionContribution | null => {
          if (!raw || typeof raw !== 'object') return null
          const record = raw as RuntimeExtensionContribution
          if (typeof record.id !== 'string' || record.id.length === 0) return null
          return {
            ...record,
            pluginId,
            template: record.template ?? template,
          }
        }
        const pluginEntries = Array.isArray(contributes['runtime.plugins'])
          ? contributes['runtime.plugins']
          : []
        for (const raw of pluginEntries) {
          const entry = annotate(raw)
          if (!entry) continue
          const state = pkg.plugins?.[entry.id]
          if (state?.enabled === false) continue
          extensions.plugins.push(entry)
          plugins.push({
            id: entry.id,
            enabled: true,
            parameters: { ...(state?.parameters ?? {}) },
          })
        }
        const commandEntries: RuntimeExtensionContribution[] = []
        const topCommands = Array.isArray(contributes['runtime.commands'])
          ? contributes['runtime.commands']
          : []
        for (const raw of topCommands) {
          const entry = annotate(raw)
          if (!entry) continue
          extensions.commands.push(entry)
          commandEntries.push(entry)
        }
        const groups = Array.isArray(contributes['runtime.commandGroups'])
          ? contributes['runtime.commandGroups']
          : []
        for (const rawGroup of groups) {
          if (!rawGroup || typeof rawGroup !== 'object') continue
          const group = rawGroup as RuntimeExtensionCommandGroup
          if (typeof group.id !== 'string') continue
          const groupMeta: RuntimeExtensionCommandGroup = {
            ...group,
            pluginId,
            template: group.template ?? template,
          }
          delete (groupMeta as { commands?: unknown }).commands
          extensions.commandGroups!.push(groupMeta)
          if (!Array.isArray(group.commands)) continue
          for (const raw of group.commands) {
            const entry = annotate(raw)
            if (!entry) continue
            entry.groupId = entry.groupId ?? group.id
            extensions.commands.push(entry)
            commandEntries.push(entry)
          }
        }
        for (const entry of commandEntries) {
          const override = pkg.commands?.[entry.id]
          commands.push({
            id: entry.id,
            enabled: override?.enabled ?? entry.enabled !== false,
            alias: override?.alias ?? entry.alias ?? '',
            keywords: override?.keywords ?? entry.keywords ?? '',
            parameters: {},
          })
        }
        const scriptEntries = Array.isArray(contributes['runtime.scripts'])
          ? contributes['runtime.scripts']
          : []
        for (const raw of scriptEntries) {
          const entry = annotate(raw)
          if (entry) extensions.scripts.push(entry)
        }
      } catch (error) {
        console.warn(`[yami] failed to load extension package "${pkg.id}":`, error)
      }
    }
    this.runtimeExtensions = extensions
    this.runtimeDefinitions = definitions
    this.plugins = plugins
    this.commands = commands as unknown as CommandsFile
  }

  /** 获取脚本参数定义 */
  private getScriptParameters(id: string): Array<ScriptParameter> {
    const contribution = this.extensionMap[id]
    if (!contribution || !Array.isArray(contribution.parameters)) {
      return []
    }
    const result: Array<ScriptParameter> = []
    for (const parameter of contribution.parameters) {
      const options = Array.isArray(parameter.options)
        ? parameter.options.map(option => (
            option !== null && typeof option === 'object' && 'value' in option
              ? option.value
              : option
          ))
        : undefined
      const item: ScriptParameter = {
        key: parameter.key,
        type: parameter.type,
        value: parameter.value ?? parameter.default ?? defaultScriptParameterValue(
          parameter.type,
          options,
        ),
      }
      if (options) item.options = options as Array<boolean | number | string>
      result.push(item)
    }
    return result
  }

  /** 重新映射脚本路径(TS->JS) */
  private remapScripts(): void {
    if (this.config.deployed) return
    const tsExtname = /\.ts$/
    const tsOutDir = this.tsOutDir
    for (const meta of this.manifest.script) {
      if (tsExtname.test(meta.path)) {
        meta.path = tsOutDir + meta.path.replace(tsExtname, '.js')
      }
    }
  }

  /**
   * 加载文件
   * @param filename /data目录下的文件名
   * @returns 文件数据
   */
  private async loadFile(filename: DataFileName): Promise<void> {
    const promise = Loader.get({
      path: `Data/${filename}.json`,
      type: 'json',
    }).then(data => {
      this[filename] = data
    })
    await (this[filename] = promise as any)
  }

  /**
   * 写入文件(Electron)
   * @param filePath 文件路径
   * @param content 数据内容
   * @returns 等待操作结束
   */
  public async writeFile(filePath: string, content: string): Promise<void> {
    return (window as any).require('electron').ipcRenderer.invoke('write-file', filePath, content)
  }

  /**
   * 获取场景数据
   * @param id 场景文件ID
   * @returns 场景数据
   */
  public getScene(id: string): SceneFile {
    const scene = this.scenes[id]
    if (scene) return scene
    throw new URIError(`Scene #${id} is missing.`)
  }

  /**
   * 从元数据中解析文件GUID
   * @param meta 文件的元数据
   * @returns 文件GUID
   */
  private parseGUID(meta: FileMeta): string {
    const match = meta.path.match(this.fileGuidRegExp)
    return match ? match[1] : ''
  }

  /** 创建自动图块模板数据映射表 */
  private createAutotileMap(): void {
    const autotiles: HashMap<AutoTileTemplate> = {}
    for (const item of this.autotiles as unknown as Array<AutoTileTemplate>) {
      autotiles[item.id] = item
    }
    this.autotiles = autotiles
  }

  /** 创建过渡映射表 */
  private createEasingMap(): void {
    const easings: HashMap<EasingData> = {}
    const keyRemap: HashMap<string> = {}
    for (const item of this.easings as unknown as Array<EasingData>) {
      easings[item.id] = item
      keyRemap[item.id] = item.id
      if (item.key) {
        keyRemap[item.key] = item.id
      }
    }
    this.easings = easings
  }

  /**
   * 编译对象中的事件
   * @param data 包含事件列表的对象
   * @param eventPath 事件路径
   * @returns (类型:指令列表)映射表
   */
  public compileEvents(data: {events: any}, eventPath: string): HashMap<CommandFunctionList> {
    const typeMap: HashMap<CommandFunctionList> = {}
    for (const event of data.events as Array<EventData>) {
      if (!event.enabled) continue
      let eventName
      let eventType
      const enumItem = Enum.get(event.type)
      if (enumItem) {
        eventName = enumItem.name
        eventType = enumItem.value
      } else {
        eventName = event.type
        eventType = event.type
      }
      event.commands.path = `@ ${eventPath}\n@ ${eventName}`
      const commandFunctions = Command.compile(event.commands)
      commandFunctions.type = eventType
      commandFunctions.path = `${eventPath}/${eventName}`
      typeMap[eventType] = commandFunctions
    }
    return data.events = typeMap
  }

  /**
   * 保存游戏数据到文件
   * @param index 存档编号
   * @param meta 存档元数据(时间、地点、截图等附加数据)
   */
  public async saveGameData(index: number, meta: AttributeMap): Promise<void> {
    const suffix = index.toString().padStart(2, '0')
    let data = {
      playTime: Time.playTime,
      actors: ActorManager.saveData(),
      party: Party.saveData(),
      team: Team.saveData(),
      scene: Scene.saveData(),
      camera: Camera.saveData(),
      variables: Variable.saveData(0),
      selfVariables: SelfVariable.saveData(),
      plugins: {},
    }
    const beforeSaveData = EventManager.emit('beforesave', {argument: data})
    if (beforeSaveData !== undefined) {
      data = beforeSaveData
    }
    switch (Stats.shell) {
      case 'electron': {
        const saveDir = Loader.routeSave('Save')
        const metaPath = Loader.routeSave(`Save/save${suffix}.meta`)
        const dataPath = Loader.routeSave(`Save/save${suffix}.save`)
        const metaText = Stats.debug
        ? JSON.stringify(meta, null, 2)
        : JSON.stringify(meta)
        const dataText = Stats.debug
        ? JSON.stringify(data, null, 2)
        : JSON.stringify(data)
        const fsp = (window as any).require('fs').promises
        // 如果不存在存档文件夹，创建它
        try {
          await fsp.stat(saveDir)
        } catch (error) {
          await fsp.mkdir(saveDir, {recursive: true})
        }
        // 异步写入元数据和存档数据
        await Promise.all([
          Data.writeFile(metaPath, metaText).catch((error: Error) => {console.warn(error)}),
          Data.writeFile(dataPath, dataText).catch((error: Error) => {console.warn(error)}),
        ])
        break
      }
      case 'browser': {
        const metaKey = `save${suffix}.meta`
        const dataKey = `save${suffix}.save`
        await Promise.all([
          IDB.setItem(metaKey, meta),
          IDB.setItem(dataKey, data),
        ])
        break
      }
    }
  }

  /**
   * 从文件中加载游戏数据
   * @param index 存档编号
   */
  public async loadGameData(index: number): Promise<void> {
    const suffix = index.toString().padStart(2, '0')
    let data
    switch (Stats.shell) {
      case 'electron':
        // 推迟到栈尾执行
        await Promise.resolve()
        try {
          // 同步读取存档数据文件
          const path = Loader.routeSave(`Save/save${suffix}.save`)
          const json = (window as any).require('fs').readFileSync(path)
          data = JSON.parse(json)
        } catch (error) {
          console.warn(error)
          return
        }
        break
      case 'browser': {
        const key = `save${suffix}.save`
        data = await IDB.getItem(key)
        break
      }
    }
    if (data && data.plugins === undefined) {
      data.plugins = {}
    }
    const beforeLoadData = EventManager.emit('beforeload', {argument: data})
    if (beforeLoadData !== undefined) {
      data = beforeLoadData
    }
    Game.reset()
    Time.playTime = data.playTime
    ActorManager.loadData(data.actors)
    Party.loadData(data.party)
    Team.loadData(data.team)
    Scene.loadData(data.scene)
    Camera.loadData(data.camera)
    Variable.loadData(0, data.variables)
    SelfVariable.loadData(data.selfVariables)
    EventManager.emit('loadsave')
  }

  /**
   * 加载存档元数据列表
   * @returns 存档元数据列表
   */
  public async loadSaveMeta(): Promise<Array<SaveMeta>> {
    const filenames: Array<string> = []
    const promises = []
    const metaname = /^save\d{2}\.meta$/
    const extname = /\.meta$/
    switch (Stats.shell) {
      case 'electron': {
        const saveDir = Loader.routeSave('Save')
        const fsp = (window as any).require('fs').promises
        // 如果不存在存档文件夹，获取空文件列表
        const files = await fsp.readdir(
          saveDir, {withFileTypes: true},
        ).catch((error: Error) => [])
        for (const file of files) {
          // 获取所有的meta文件名
          if (file.isFile() && metaname.test(file.name)) {
            filenames.push(file.name)
          }
        }
        // 加载所有meta文件
        for (const filename of filenames) {
          const filepath = Loader.routeSave(`Save/${filename}`)
          promises.push(
            fsp.readFile(filepath, 'utf8').then(
              (string: string) => JSON.parse(string)
          ))
        }
        break
      }
      case 'browser':
        for (const key of await IDB.getKeys()) {
          if (metaname.test(key)) {
            filenames.push(key)
          }
        }
        for (const filename of filenames.sort()) {
          promises.push(IDB.getItem(filename))
        }
        break
    }
    return Promise.all(promises).then(data => {
      const list: Array<SaveMeta> = []
      const length = data.length
      for (let i = 0; i < length; i++) {
        // 如果meta数据有效，添加到列表中返回
        if (data[i]) {
          const name = filenames[i].replace(extname, '')
          const index = parseInt(name.slice(-2))
          list.push({
            index: index,
            name: name,
            data: data[i],
          })
        }
      }
      return list
    })
  }

  /**
   * 删除游戏数据存档文件
   * @param index 存档编号
   */
  public async deleteGameData(index: number): Promise<void> {
    const suffix = index.toString().padStart(2, '0')
    switch (Stats.shell) {
      case 'electron': {
        const metaPath = Loader.routeSave(`Save/save${suffix}.meta`)
        const dataPath = Loader.routeSave(`Save/save${suffix}.save`)
        const fsp = (window as any).require('fs').promises
        await Promise.all([
          // 异步删除元数据和存档数据
          fsp.unlink(metaPath).catch((error: Error) => {console.warn(error)}),
          fsp.unlink(dataPath).catch((error: Error) => {console.warn(error)}),
        ])
        break
      }
      case 'browser': {
        const metaKey = `save${suffix}.meta`
        const dataKey = `save${suffix}.save`
        await Promise.all([
          IDB.removeItem(metaKey),
          IDB.removeItem(dataKey),
        ])
        break
      }
    }
  }

  /**
   * 保存全局数据到文件
   */
  public async saveGlobalData(): Promise<void> {
    const data = {
      language: Local.language,
      canvasWidth: Stage.width,
      canvasHeight: Stage.height,
      sceneScale: Scene.scale,
      uiScale: UI.scale,
      variables: Variable.saveData(1),
    }
    switch (Stats.shell) {
      case 'electron': {
        const fs = (window as any).require('fs')
        const saveDir = Loader.routeSave('Save')
        const savePath = Loader.routeSave('Save/global.save')
        // 调试模式下输出格式化的JSON
        // 发布模式下输出压缩后的JSON
        const json = Stats.debug
        ? JSON.stringify(data, null, 2)
        : JSON.stringify(data)
        // 如果不存在存档文件夹，创建它
        if (!fs.existsSync(saveDir)) {
          fs.mkdirSync(saveDir, {recursive: true})
        }
        // 写入全局数据到缓存文件
        await Data.writeFile(savePath, json)
        break
      }
      case 'browser': {
        const key = 'global.save'
        await IDB.setItem(key, data)
        break
      }
    }
  }

  /**
   * 从文件中加载全局数据
   */
  public async loadGlobalData(): Promise<void> {
    switch (Stats.shell) {
      case 'electron':
        try {
          // 读取数据文件
          const fsp = (window as any).require('fs').promises
          const path = Loader.routeSave('Save/global.save')
          const json = await fsp.readFile(path)
          this.globalData = JSON.parse(json)
        } catch (error) {
          // 不存在全局存档
        }
        break
      case 'browser':
        this.globalData = await IDB.getItem('global.save')
        break
    }
    // 创建默认全局数据
    const defaultData: GlobalSaveData = {
      language: this.config.localization.default,
      canvasWidth: this.config.resolution.width,
      canvasHeight: this.config.resolution.height,
      sceneScale: this.config.resolution.sceneScale,
      uiScale: this.config.resolution.uiScale,
      variables: {},
    }
    // 如果存在全局数据，检查并修补缺失的属性
    // 否则使用默认全局数据
    if (this.globalData) {
      const globalData = this.globalData as any
      for (const key of Object.keys(defaultData) as Array<keyof GlobalSaveData>) {
        if (globalData[key] === undefined) {
          globalData[key] = defaultData[key]
        }
      }
      // 以调试模式运行时重置部分数据
      if (Stats.debug) {
        for (const key of [
          'language',
          'canvasWidth',
          'canvasHeight',
          'sceneScale',
          'uiScale'
        ] as Array<keyof GlobalSaveData>) {
          globalData[key] = defaultData[key]
        }
      }
    } else {
      this.globalData = defaultData
    }
  }

  /**
   * 加载配置文件
   */
  public async loadConfig(): Promise<void> {
    this.config = await Loader.get({
      path: 'Data/config.json',
      type: 'json',
    })
  }

  /**
   * 加载TS配置文件
   */
  public async loadTSConfig(): Promise<void> {
    if (!this.config.deployed) {
      const tsconfig = await Loader.get({
        path: 'tsconfig.json',
        type: 'text',
      })
      const match = tsconfig.match(/"outDir"\s*:\s*"(.*?)"/)
      if (!match) {
        throw new Error('Unable to get "outDir" from "tsconfig.json".')
      }
      this.tsOutDir = match[1]
      if (!/\/$/.test(this.tsOutDir)) {
        this.tsOutDir += '/'
      }
    }
  }

  /**
   * 加载存档目录路径(Node.js)
   */
  public async loadSaveDirPath(): Promise<void> {
    if (Stats.shell === 'electron') {
      const {location, subdir} = this.config.save
      if (location === 'local') {
        this.saveDir = (window as any).__dirname
      } else {
        const dirname = await
        (window as any).require('electron').ipcRenderer
        .invoke('get-dir-path', location)
        const folder = this.sanitizeFolderName(subdir)
        this.saveDir = (window as any).require('path').resolve(dirname, folder)
      }
    }
  }

  /**
   * 规范化文件夹名称
   * @param name 文件夹名称
   * @returns 过滤非法字符后的名称
   */
  public sanitizeFolderName(name: string) {
    // 移除Windows/macOS/Linux不允许的字符
    name = name.replace(/[\/:*?"<>|]/g, "")
    // 去掉开头和结尾的空格
    name = name.replace(/^\s+|\s+$/g, "")
    // Windows不能以"."结尾
    name = name.replace(/\.$/, "")
    // 避免Windows设备名（不区分大小写）
    const reservedNames = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i
    if (reservedNames.test(name)) {
      // 添加后缀以避免冲突
      name += "_safe"
    }
    // 避免空字符串
    return name || "default_folder"
  }
}

/** ******************************** 索引数据库管理器 ******************************** */

let IDB = new class IDBManager {
  /** 数据库Promise */
  private promise?: Promise<IDBDatabase>

  /**
   * 打开数据库
   * @returns 对象存储空间
   */
  private async open(): Promise<IDBObjectStore> {
    if (!this.promise) {
      // localStorage数据容量有限，indexedDB可以存放大量数据
      const dbName = 'yami-rpg:' + Data.config.gameId
      const request = indexedDB.open(dbName)
      request.onupgradeneeded = (event: any) => {
        const db = event.target.result
        db.createObjectStore('game-data', {keyPath: 'key'})
      }
      this.promise = new Promise(resolve => {
        request.onsuccess = (event: any) => {
          resolve(event.target.result)
        }
      })
    }
    const db = await this.promise
    const transaction = db.transaction(['game-data'], 'readwrite')
    return transaction.objectStore('game-data')
  }

  /**
   * 获取所有数据键(游戏存档文件名)
   * @returns 键列表
   */
  public async getKeys(): Promise<Array<string>> {
    return new Promise(resolve => {
      this.open().then(objectStore => {
        const request = objectStore.getAllKeys()
        request.onsuccess = (event: any) => {
          resolve(event.target.result)
        }
      })
    })
  }

  /**
   * 获取数据内容
   * @param key 键(存档文件名)
   * @returns 读取的数据
   */
  public async getItem(key: string): Promise<any> {
    return new Promise(resolve => {
      this.open().then(objectStore => {
        const request = objectStore.get(key)
        request.onsuccess = (event: any) => {
          resolve(event.target.result?.value)
        }
      })
    })
  }

  /**
   * 设置数据内容
   * @param key 键(存档文件名)
   * @param value 写入的数据
   */
  public async setItem(key: string, value: any): Promise<void> {
    return new Promise(resolve => {
      this.open().then(objectStore => {
        const request = objectStore.put({key, value})
        request.onsuccess = event => {
          resolve()
        }
      })
    })
  }

  /**
   * 移除数据内容
   * @param key 键(存档文件名)
   */
  public async removeItem(key: string): Promise<void> {
    return new Promise(resolve => {
      this.open().then(objectStore => {
        const request = objectStore.delete(key)
        request.onsuccess = event => {
          resolve()
        }
      })
    })
  }
}
