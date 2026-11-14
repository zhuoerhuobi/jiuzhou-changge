"""Create the first administrator interactively, outside public HTTP routes."""

from getpass import getpass

from jiuzhou_api.accounts import PasswordChange, UserCreate, create_user
from jiuzhou_api.store import migrate, write_store


def main() -> None:
    migrate()
    username = input("用户名: ").strip()
    display_name = input("显示名称: ").strip()
    password = getpass("密码（至少 10 位）: ")
    if password != getpass("再次输入密码: "):
        raise SystemExit("两次密码不一致。")
    PasswordChange(current_password=password, password=password)
    with write_store() as store:
        if store.connection.execute("SELECT 1 FROM users WHERE role='admin'").fetchone():
            raise SystemExit("已有管理员，请在设置的成员栏目创建账户。")
        user = create_user(store, UserCreate(
            username=username, display_name=display_name, role="admin",
        ), password)
    print(f"已创建管理员 {user.username}。")


if __name__ == "__main__":
    main()
