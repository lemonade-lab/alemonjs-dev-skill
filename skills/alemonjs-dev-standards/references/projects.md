# 项目识别

## 确认运行对象

从启动命令和宿主实际加载的包开始。检查 package.json 的 name、type、exports、main、files、scripts 和依赖声明。目录名不一定是注册名。源码入口也不一定等于分发入口。工作区内要确认子包、依赖提升、链接和宿主的解析位置。

- 在目标包和宿主分别检查框架解析结果。CommonJS 可用 node -p "require.resolve('alemonjs')"，ESM 可用 node --input-type=module -e "console.log(import.meta.resolve('alemonjs'))"。条件导出可能不同。
- 查实际安装包的版本、公开导出和类型。版本范围只表示声明。出现上下文缺失时，检查是否有多份框架实例、是否脱离当前事件、是否从错误入口加载。
- 查启动脚本、构建别名与宿主重载方式。确认本次修改需要重新编译、重载插件还是重启宿主。

## 识别入口

沿 defineChildren 参数、register 返回值、导入对象和生命周期展开检查。一个工程可以仅提供部分能力。

| 入口线索 | 要确认的行为 |
|---|---|
| response、responseRouter | 命令或事件由哪张路由表消费 |
| middleware、middlewareRouter | 先后顺序、放行和终止条件 |
| responseContent、middlewareContent | 会话在哪个阶段接管事件 |
| expose | 是注册提供方，还是只调用其他插件 |
| koaRouter、panelTitle | 接口挂载、访问控制与页面资源 |
| onCreated、onDispose | 资源何时启动，谁负责释放 |

同一阶段的多个注册字段可能存在优先级。查看目标版本如何选择字段，避免假定它们自动合并。入口缺失时检查宿主加载规则与实际分发结果，不要仅依据目录新增第二套注册。

## 可选的只读盘点

将 SKILL_DIR 指向本技能的根目录。在目标工程运行

```sh
node "$SKILL_DIR/scripts/inspect-project.mjs" .
node "$SKILL_DIR/scripts/inspect-project.mjs" /path/to/workspace --workspace
```

工作区模式检查直接子目录，筛选声明 alemonjs 或检测到 defineChildren 的包。嵌套工作区需要指定相应的父目录。加 --json 可输出结构化结果。工具仅扫描包清单和 src、test、tests 下的源码，不执行目标项目。静态命中可能来自注释或未挂载代码，别名和自定义目录也可能漏检。版本来自 node_modules 路径探测，特殊解析环境应使用实际包管理器复核。
