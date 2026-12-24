from datetime import date
from typing import Annotated, Literal, Self
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

Slug = Annotated[str, Field(pattern=r"^[a-zA-Z0-9-]{1,100}$")]
Term = Annotated[str, Field(min_length=1, max_length=80)]
Money = Annotated[int, Field(ge=0, le=2**63 - 1)]
Metric = Annotated[float, Field(ge=0, le=1_000_000)]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class Page(Strict):
    page: int = Field(1, ge=1, le=10000)
    size: int = Field(12, ge=1, le=48)


class Filters(Page):
    q: Term | None = None
    model: Slug | None = None
    sourced: bool | None = None
    track: bool | None = None
    min_acceleration: Metric | None = None
    max_acceleration: Metric | None = None
    brand: Slug | None = None
    category: Slug | None = None
    kind: Literal["car", "bike"] | None = None
    fuel: Term | None = None
    transmission: Term | None = None
    min_cents: Money | None = None
    max_cents: Money | None = None
    min_power: Metric | None = None
    max_power: Metric | None = None
    min_cc: Metric | None = None
    max_cc: Metric | None = None
    year: int | None = Field(None, ge=1885, le=2200)
    road_legal: bool | None = None
    configurable: bool | None = None
    featured: bool | None = None
    sort: Literal[
        "recommended",
        "brand",
        "acceleration",
        "name",
        "price",
        "power",
        "year",
        "-name",
        "-price",
        "-power",
        "-year",
    ] = "name"

    @model_validator(mode="after")
    def bounds(self) -> Self:
        for low, high in [
            (self.min_cents, self.max_cents),
            (self.min_power, self.max_power),
            (self.min_cc, self.max_cc),
            (self.min_acceleration, self.max_acceleration),
        ]:
            if low is not None and high is not None and low > high:
                raise ValueError("Invalid range")
        return self


class Preview(Strict):
    vehicle_id: UUID
    option_ids: list[UUID] = Field(max_length=32)
    revision: int = Field(ge=1)


class Compare(Strict):
    ids: list[UUID] = Field(min_length=2, max_length=4)


class Named(BaseModel):
    id: UUID
    name: str
    slug: str


class Category(Named):
    kind: str


class Dealer(BaseModel):
    id: UUID
    name: str
    city: str
    timezone: str


class Circuit(Named):
    country: str
    length_m: int | None


class Vehicle(Named):
    power_kw: float | None = None
    torque_nm: float | None = None
    displacement_cc: float | None = None
    zero_100_s: float | None = None
    brand: str
    category: str
    kind: str
    model_year: int | None
    variant: str | None
    fuel: str | None
    transmission: str | None
    road_legal: bool | None
    competition_only: bool
    test_drive: bool
    test_ride: bool
    configurable: bool
    featured: bool
    revision: int
    verification: str
    base_cents: int | None
    currency: str | None
    demo_price: bool
    source_url: str | None
    checked_on: date | None
    short_description: str | None


class Detail(Vehicle):
    description: str | None
    drivetrain: str | None
    country: str | None
    production_status: str | None


class Specs(BaseModel):
    source_url: str | None = None
    checked_on: date | None = None
    displacement_cc: float | None = None
    cylinders: float | None = None
    power_kw: float | None = None
    torque_nm: float | None = None
    max_rpm: float | None = None
    compression_ratio: float | None = None
    top_kmh: float | None = None
    zero_100_s: float | None = None
    zero_200_s: float | None = None
    braking_100_m: float | None = None
    length_mm: float | None = None
    width_mm: float | None = None
    height_mm: float | None = None
    wheelbase_mm: float | None = None
    clearance_mm: float | None = None
    kerb_kg: float | None = None
    dry_kg: float | None = None
    seat_height_mm: float | None = None
    gears: float | None = None
    tank_l: float | None = None
    battery_kwh: float | None = None
    charge_min: float | None = None
    range_km: float | None = None
    engine_configuration: str | None = None
    aspiration: str | None = None
    cooling: str | None = None
    front_suspension: str | None = None
    rear_suspension: str | None = None
    front_brakes: str | None = None
    rear_brakes: str | None = None
    tyres: str | None = None
    motor_configuration: str | None = None
    range_standard: str | None = None


class Asset(BaseModel):
    storage_key: str
    type: str
    mime: str
    width: int | None
    height: int | None
    bytes: int | None
    position: int
    alt: str
    source: str
    licence: str
    attribution: str | None


class Option(BaseModel):
    id: UUID
    group_key: str
    code: str
    delta_cents: int
    is_default: bool
    material: str
    target_node: str


class Choices(BaseModel):
    revision: int
    currency: str | None
    demo_price: bool
    options: list[Option]
    conflicts: list[tuple[UUID, UUID]]


class Concept(Choices):
    id: UUID
    rules: list[str]
    base_cents: int


class Quote(BaseModel):
    rules: list[str] = Field(default_factory=list)
    revision: int
    base_cents: int
    currency: str
    demo_price: bool
    lines: list[Option]
    total_cents: int


class Row(BaseModel):
    key: str
    unit: str | None
    values: list[float | str | None]
    comparable: bool
    different: bool | None


class Comparison(BaseModel):
    vehicles: list[Vehicle]
    rows: list[Row]


class Results[T](BaseModel):
    items: list[T]
    total: int
    page: int
    size: int
