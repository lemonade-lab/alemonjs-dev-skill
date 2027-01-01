<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>应用设置</title>
  <link rel="stylesheet" href="./src/style.css">
</head>
<body>
  <main>
    <header><small>@@NAME@@</small><h1>应用设置</h1></header>
    <form>
      <label for="title">显示名称</label>
      <input id="title" maxlength="64" required disabled>
      <p id="status" role="status" aria-live="polite">正在加载…</p>
      <footer>
        <button type="button" id="reload">重新读取</button>
        <button type="submit" id="save" disabled>保存修改</button>
      </footer>
    </form>
  </main>
  <script type="module" src="./src/main.ts"></script>
</body>
</html>
