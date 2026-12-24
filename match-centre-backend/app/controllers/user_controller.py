from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models import AdminTournament, Role, Tournament, User
from app.services import auth_service
from app.services.serializers import user_out
from app.utils.errors import conflict, invalid, not_found
from app.utils.hashing import hash_password
from app.utils.pagination import like, paginate


def _roles(db: Session, names: list[str]) -> list[Role]:
    return list(db.scalars(select(Role).where(Role.name.in_(names))))


def _detail(db: Session, u: User) -> dict:
    scope = db.scalars(select(AdminTournament.tournament_id).where(AdminTournament.user_id == u.id))
    return {**user_out(u), "roles": sorted(u.role_names), "isActive": u.is_active, "tournamentIds": list(scope)}


def _set_scope(db: Session, user_id: int, tournament_ids: list[str]) -> None:
    for tid in tournament_ids:
        if not db.get(Tournament, tid):
            raise invalid(f"Unknown tournament {tid}.")
    db.execute(delete(AdminTournament).where(AdminTournament.user_id == user_id))
    db.add_all(AdminTournament(user_id=user_id, tournament_id=t) for t in set(tournament_ids))


def list_users(db: Session, page: int, limit: int, q: str):
    query = select(User).order_by(User.name)
    if q.strip():
        query = query.where(User.name.ilike(like(q), escape="\\") | User.email.ilike(like(q), escape="\\"))
    return paginate(db, query, page, limit, lambda u: _detail(db, u))


def create_user(db: Session, data):
    email = data.email.strip().lower()
    if db.scalar(select(User).where(User.email == email)):
        raise conflict("A user with this email already exists.", "duplicate_email")
    user = User(email=email, name=data.name.strip(), password_hash=hash_password(data.password), roles=_roles(db, data.roles))
    db.add(user)
    db.flush()
    _set_scope(db, user.id, data.tournamentIds)
    db.commit()
    return _detail(db, user)


def update_user(db: Session, actor: User, user_id: int, data):
    user = db.get(User, user_id)
    if not user:
        raise not_found("User")
    if user.id == actor.id and (data.isActive is False or (data.roles is not None and "superuser" not in data.roles)):
        raise conflict("You cannot remove your own super user access.")
    if data.name is not None:
        user.name = data.name.strip()
    if data.roles is not None:
        user.roles = _roles(db, data.roles)
    if data.password is not None:
        user.password_hash = hash_password(data.password)
    if data.isActive is not None:
        user.is_active = data.isActive
    if data.password is not None or data.isActive is False:
        auth_service.revoke_all(db, user.id)
    if data.tournamentIds is not None:
        _set_scope(db, user.id, data.tournamentIds)
    db.commit()
    return _detail(db, user)
