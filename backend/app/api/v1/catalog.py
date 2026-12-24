from contextlib import contextmanager
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import catalog as m
from app.repositories import catalog as repo
from app.schemas import catalog as s
from app.services import catalog as service
from app.services import discovery, showroom

read_session = contextmanager(repo.session)

router = APIRouter(prefix="/api/v1", tags=["catalogue"])
DB = Annotated[Session, Depends(repo.session, scope="function")]
Paging = Annotated[s.Page, Query()]
Filtering = Annotated[s.Filters, Query()]


@router.get("/showrooms/{kind}/{slug}")
def vehicle_showroom(
    request: Request, kind: Literal["car", "bike"], slug: s.Slug
) -> showroom.Showroom:
    with read_session(request) as db:
        return showroom.read(db, kind, slug)


@router.get("/brands", response_model=s.Results[s.Named])
def brands(db: DB, p: Paging) -> Any:
    return repo.paginate(db, select(m.brands).order_by(repo.b.slug), p)


@router.get("/brands/{slug}", response_model=s.Named)
def brand(db: DB, slug: s.Slug) -> Any:
    return repo.one(db, select(m.brands).where(repo.b.slug == slug.lower()))


@router.get("/categories", response_model=s.Results[s.Category])
def categories(db: DB, p: Paging) -> Any:
    return repo.paginate(db, select(m.categories).order_by(repo.c.slug), p)


@router.get("/vehicles", response_model=s.Results[s.Vehicle])
@router.get("/search", response_model=s.Results[s.Vehicle])
def vehicles(request: Request, p: Filtering) -> Any:
    """Published machines only. Example: ?brand=porsche&sort=-power"""
    with read_session(request) as db:
        return repo.listing(db, p)


@router.get("/vehicles/featured", response_model=s.Results[s.Vehicle])
def featured(db: DB, p: Filtering) -> Any:
    if p.featured is False:
        raise HTTPException(422, "Featured route requires featured=true")
    return repo.listing(db, p.model_copy(update={"featured": True}))


@router.get("/vehicles/{slug}", response_model=s.Detail)
def detail(db: DB, slug: s.Slug) -> Any:
    return repo.one(db, repo.summary.where(repo.v.slug == slug.lower()))


@router.get("/vehicles/{slug}/specifications", response_model=s.Specs)
def specifications(db: DB, slug: s.Slug) -> Any:
    """Null denotes unavailable evidence."""
    vid = detail(db, slug)["id"]
    return (
        db.execute(select(m.specs).where(repo.s.vehicle_id == vid)).mappings().one_or_none() or {}
    )


@router.get("/vehicles/{slug}/media", response_model=list[s.Asset])
def media(db: DB, slug: s.Slug) -> Any:
    col = m.media.c
    return (
        db.execute(
            select(m.media)
            .where(col.vehicle_id == detail(db, slug)["id"], col.available)
            .order_by(col.position, col.id)
        )
        .mappings()
        .all()
    )


@router.get("/vehicles/{slug}/options", response_model=s.Choices)
def options(db: DB, slug: s.Slug) -> Any:
    vehicle = detail(db, slug)
    data = (
        repo.choices(db, vehicle["id"])
        if vehicle["configurable"]
        else {"options": [], "conflicts": []}
    )
    return {**vehicle, **data}


@router.get("/heritage/{brand}")
def heritage(
    db: DB,
    brand: s.Slug,
    family: s.Slug | None = None,
    offset: Annotated[int, Query(ge=0, le=10000)] = 0,
) -> list[showroom.ArchiveCard]:
    q = (
        repo.public.join(m.heritage, m.heritage.c.vehicle_id == repo.v.id)
        .where(repo.b.slug == brand)
        .add_columns(m.heritage.c.record.label("archive"))
    )
    if family:
        q = q.where(m.heritage.c.family == family.upper())
    return [
        showroom.ArchiveCard(
            vehicle=s.Vehicle.model_validate(row),
            archive={k: v for k, v in row.archive.items() if k != "metrics"},
            power=row.archive["metrics"].get("power_kw"),
        )
        for row in db.execute(q.order_by(repo.v.slug).offset(offset).limit(100)).mappings()
    ]


@router.post("/compare/studio")
def studio(db: DB, p: s.Compare) -> list[showroom.Showroom]:
    service.distinct(p.ids)
    rows = {
        row.id: showroom.pack(dict(row))
        for row in db.execute(showroom.query().where(repo.v.id.in_(p.ids))).mappings()
    }
    if len(rows) != len(p.ids):
        raise HTTPException(404, "Record not found")
    return [rows[i] for i in p.ids]


@router.post("/compare", response_model=s.Comparison)
def compare(db: DB, p: s.Compare) -> Any:
    """Compare two to four distinct public vehicles in request order."""
    return service.compare(db, p)


@router.get("/configurations/concepts/{slug}", response_model=s.Concept)
def concept_options(slug: s.Slug) -> Any:
    from app.services.concepts import concept

    return concept(slug)


@router.post("/configurations/preview", response_model=s.Quote)
def preview(db: DB, p: s.Preview) -> Any:
    """Use option_ids=[] for defaults. Seed prices are simulated USD cents."""
    return service.quote(db, p)


@router.get("/dealerships", response_model=s.Results[s.Dealer])
def dealerships(db: DB, p: Paging) -> Any:
    d = m.dealers.c
    return repo.paginate(
        db, select(m.dealers).where(d.archived_at.is_(None)).order_by(d.name, d.id), p
    )


@router.get("/motorsport/series", response_model=s.Results[s.Named])
def series(db: DB, p: Paging) -> Any:
    return repo.paginate(db, select(m.series).order_by(m.series.c.slug), p)


@router.get("/motorsport/circuits", response_model=s.Results[s.Circuit])
def circuits(db: DB, p: Paging) -> Any:
    return repo.paginate(db, select(m.circuits).order_by(m.circuits.c.slug), p)


@router.get("/discovery/facets")
def facets(request: Request, kind: Literal["car", "bike"]) -> discovery.Facets:
    with read_session(request) as db:
        return discovery.facets(db, kind)


@router.post("/discovery/recommend")
def recommendations(request: Request, p: discovery.Preferences) -> list[discovery.Match]:
    with read_session(request) as db:
        return discovery.recommend(db, p)


@router.get("/vehicles/{slug}/similar")
def similar(request: Request, slug: s.Slug) -> list[discovery.Match]:
    with read_session(request) as db:
        return discovery.similar(db, slug)


@router.post("/discovery/selection", response_model=list[s.Vehicle])
def selection(db: DB, p: discovery.Selection) -> Any:
    rows = {r.id: r for r in db.execute(repo.summary.where(repo.v.id.in_(p.ids))).mappings()}
    return [rows[i] for i in dict.fromkeys(p.ids) if i in rows]
