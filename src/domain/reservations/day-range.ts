import { isValidDate, localRangeBounds, localToday } from "@/domain/analytics/range";

/**
 * Día que muestra el listado de reservas del panel, siempre en la zona
 * horaria del local (no la del servidor): "hoy" es el día local y el rango
 * va de medianoche a medianoche locales [start, end).
 */
export function reservationsDayRange(params: {
  date?: string | null;
  now: Date;
  timezone: string;
}) {
  const today = localToday(params.now, params.timezone);
  const selectedDate = isValidDate(params.date) ? params.date : today;
  const { start, end } = localRangeBounds({ from: selectedDate, to: selectedDate }, params.timezone);
  return { today, selectedDate, isToday: selectedDate === today, start, end };
}
