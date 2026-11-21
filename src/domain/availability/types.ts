import type { DurationRule, ScheduleOverride } from "./rules";

export type TimeRange = {
  start: Date;
  end: Date;
};

export type ExistingReservation = {
  id?: string;
  dateTime: Date;
  partySize: number;
  durationMinutes: number;
  status: string;
  tableIds?: string[];
};

export type AvailabilityBlock = {
  startTime: Date;
  endTime: Date;
};

export type ServiceScheduleDay = {
  dayOfWeek: number;
  openTime: string;
  closeTime: string;
  /** Última hora de inicio de reserva (null/undefined = cierre - duración). */
  lastBookingTime?: string | null;
  isActive: boolean;
};

export type TableInfo = {
  id: string;
  minCapacity: number;
  maxCapacity: number;
  status: string;
  /** false = reservada para walk-in/teléfono: no se ofrece online. */
  onlineBookable?: boolean;
};

/** Mesas que se pueden unir para un grupo (plano de sala). */
export type TableCombinationInfo = {
  id: string;
  tableIds: string[];
  minCapacity: number;
  maxCapacity: number;
};

export type VenueAvailabilityConfig = {
  timezone: string;
  capacityMode: "simple" | "tables";
  totalCapacity: number;
  slotIntervalMinutes: number;
  bufferMinutes: number;
  maxPartySize: number;
};

export type ServiceConfig = {
  id: string;
  durationMinutes: number;
  schedules: ServiceScheduleDay[];
  /** Intervalo propio del servicio (null = el del local). */
  slotIntervalMinutes?: number | null;
  /** Aforo del servicio completo en cubiertos (solo online). */
  maxCoversPerService?: number | null;
  /** Control de entradas: cubiertos que empiezan en un mismo slot (solo online). */
  maxCoversPerSlot?: number | null;
  /** Reservas que empiezan en un mismo slot (solo online). */
  maxReservationsPerSlot?: number | null;
};

/**
 * Reglas que solo aplican a reservas online (widget, marketplace, canales).
 * Sin este bloque el motor calcula como el equipo: solo aforo físico.
 */
export type OnlineRules = {
  now: Date;
  minAdvanceMinutes: number;
  maxAdvanceDays: number;
  /** null = sin tope propio (se usa maxPartySize). */
  maxOnlinePartySize: number | null;
  /** Modo simple: cubiertos que nunca se ofrecen online. */
  walkInReservedCovers: number;
};

export type AvailabilityInput = {
  date: string;
  partySize: number;
  venue: VenueAvailabilityConfig;
  service: ServiceConfig;
  existingReservations: ExistingReservation[];
  blocks: AvailabilityBlock[];
  tables?: TableInfo[];
  /** Combinaciones de mesas: se usan si ninguna mesa sola encaja con el grupo. */
  combinations?: TableCombinationInfo[];
  isClosed?: boolean;
  /** Horario especial del día (excepción de calendario). */
  scheduleOverride?: ScheduleOverride;
  /** Duración por tamaño de grupo; sin reglas se usa service.durationMinutes. */
  durationRules?: DurationRule[];
  /** Presente solo para el canal online. */
  online?: OnlineRules;
};

export type AvailabilitySlot = {
  dateTime: string;
  serviceId: string;
  availableCapacity: number;
  tableIds?: string[];
  /** Duración que tendrá la reserva en este slot. */
  durationMinutes?: number;
};
