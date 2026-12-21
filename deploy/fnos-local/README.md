# fnOS 本地验证部署

这个目录用于在 fnOS 上运行 TodoGarden 的本地基线实例。

## 目录

在 fnOS 上使用以下目录保存 Compose 项目和数据。

```text
/vol1/1000/Docker/opentodo/
├── docker-compose.yml
├── .env
└── data/
```

`data/` 是 TodoGarden 的持久化数据目录，包含数据库、附件和本地备份。`.env` 包含本机地址和首次初始化 Token，只保留在 fnOS，不提交到 Git。

## 启动

```sh
docker compose up -d
docker compose ps
docker compose logs --tail=100 opentodo
```

本地访问地址是 `http://192.168.1.10:8085`。第一次打开时创建 owner 账户，并输入 `.env` 中的 `OPENTODO_SETUP_TOKEN`。

## 更新

更新前先完成 TodoGarden 备份或复制 `data/`，再修改 `OPENTODO_IMAGE`，执行下面的命令。

```sh
docker compose pull
docker compose up -d
docker compose ps
```

后续从 fork 构建自定义镜像时，只替换 `OPENTODO_IMAGE`，保持数据目录和访问地址不变。
