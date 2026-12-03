import { METRO_TAXI_STANDS } from '@street-racing/game-config';
import { NavigationManager, type RoadGraphNavigator } from '@street-racing/physics';
import type {
  CharacterMotionState,
  ControlTargetMode,
  NavigationJobState,
  NavigationRouteMode,
  NavigationTelemetryState,
  TaxiBookingRequest,
  TaxiTripRecord,
  Vec3Tuple,
} from '@street-racing/shared-types';

const PASSENGER_NAMES = [
  'Nadia Rahman',
  'Tariqul Hasan',
  'Farhana Kabir',
  'Arman Siddiqui',
  'Sadia Chowdhury',
  'Imran Mahmud',
  'Mehedi Islam',
  'Tania Akter',
];

export const PICKUP_INTERACT_RADIUS_M = 16;
export const DROPOFF_INTERACT_RADIUS_M = 16;

export interface TaxiLifeCompletionEvent {
  tripId: string;
  passengerName: string;
  pickupName: string;
  destinationName: string;
  distanceMeters: number;
  fareEarned: number;
  tipEarned: number;
  xpEarned: number;
  rating: number;
  vehicleId: string;
}

export interface PassengerNpcSnapshot {
  visible: boolean;
  x: number;
  y: number;
  z: number;
  heading: number;
  motionState: CharacterMotionState;
  waving: boolean;
}

export interface TaxiLifeSnapshot {
  taxiServiceOnline: boolean;
  activeBooking: TaxiBookingRequest | null;
  availableRequests: TaxiBookingRequest[];
  tripHistory: TaxiTripRecord[];
  navigationRoutePoints: Vec3Tuple[];
  nextTurnHint: string;
  routeDistanceRemainingM: number;
  passengerStatusText: string;
  passengerBoardingPct: number;
  canConfirmPickup: boolean;
  canConfirmDropoff: boolean;
  passengerNpc: PassengerNpcSnapshot;
  navigation: NavigationTelemetryState;
}

/**
 * State machine managing Metro City Taxi Bookings + Real-Time Road-Graph GPS Navigation:
 * NO_ACTIVE_JOB -> BOOKING_ACCEPTED -> NAVIGATING_TO_PICKUP -> ARRIVED_AT_PICKUP ->
 * [confirmPickup] -> PASSENGER_ONBOARD -> NAVIGATING_TO_DESTINATION -> ARRIVED_AT_DESTINATION ->
 * [confirmDropoff] -> TRIP_COMPLETED (+ CANCELLED / EXPIRED).
 */
export class TaxiLifeManager {
  private readonly navigator: RoadGraphNavigator;
  public readonly navigationManager: NavigationManager;

  private taxiServiceOnline = true;
  private availableRequests: TaxiBookingRequest[] = [];
  private activeBooking: TaxiBookingRequest | null = null;
  private tripHistory: TaxiTripRecord[] = [];
  private requestCounter = 0;
  private simTimeMs = 0;
  private dispatchCooldownSec = 1.0;

  private boardingConfirmed = false;
  private dropoffConfirmed = false;
  private boardingSec = 0;
  private unloadingSec = 0;
  private collisionPenaltyCount = 0;
  private activeVehicleId = 'sr_apex_gt';
  private activeFareMultiplier = 1;

  private freeWaypoint: {
    id: string;
    label: string;
    x: number;
    z: number;
  } | null = null;

  private passengerNpc: PassengerNpcSnapshot = {
    visible: false,
    x: 0,
    y: 0,
    z: 0,
    heading: 0,
    motionState: 'idle',
    waving: false,
  };

  private readonly onTripCompleted?: (evt: TaxiLifeCompletionEvent) => void;

  constructor(options: {
    navigator: RoadGraphNavigator;
    initialHistory?: TaxiTripRecord[];
    taxiServiceOnline?: boolean;
    routeMode?: NavigationRouteMode;
    onTripCompleted?: (evt: TaxiLifeCompletionEvent) => void;
  }) {
    this.navigator = options.navigator;
    this.navigationManager = new NavigationManager(
      options.navigator.graph,
      options.routeMode ?? 'fastest',
    );
    this.tripHistory = options.initialHistory ? [...options.initialHistory] : [];
    this.taxiServiceOnline = options.taxiServiceOnline ?? true;
    this.onTripCompleted = options.onTripCompleted;
  }

  public setRouteMode(mode: NavigationRouteMode): void {
    this.navigationManager.setRouteMode(mode);
  }

  public setFreeWaypoint(
    wp: { id: string; label: string; x: number; z: number } | null,
    posX = 0,
    posZ = 0,
  ): void {
    this.freeWaypoint = wp;
    if (!this.activeBooking) {
      if (wp) {
        this.navigationManager.setTarget(
          {
            jobState: 'NO_ACTIVE_JOB',
            targetType: 'waypoint',
            targetLabel: wp.label,
            bookingId: wp.id,
            targetX: wp.x,
            targetZ: wp.z,
          },
          posX,
          posZ,
        );
        this.navigationManager.update(0.016, posX, posZ, 0, 14);
      } else {
        this.navigationManager.setTarget(
          {
            jobState: 'NO_ACTIVE_JOB',
            targetType: 'none',
            targetLabel: 'Free Roam',
            targetX: null,
            targetZ: null,
          },
          posX,
          posZ,
        );
      }
    }
  }

  public setServiceOnline(online: boolean): void {
    this.taxiServiceOnline = online;
    if (!online) {
      this.availableRequests = [];
    } else if (this.availableRequests.length === 0 && !this.activeBooking) {
      this.dispatchCooldownSec = 0.2;
    }
  }

  public generateBookingNow(playerX: number, playerZ: number): TaxiBookingRequest | null {
    if (METRO_TAXI_STANDS.length < 2) return null;

    const sorted = [...METRO_TAXI_STANDS].sort((a, b) => {
      const da = Math.hypot(a.x - playerX, a.z - playerZ);
      const db = Math.hypot(b.x - playerX, b.z - playerZ);
      return da - db;
    });

    const pickupPool = sorted.slice(0, Math.min(4, sorted.length));
    const pickup = pickupPool[Math.floor(Math.random() * pickupPool.length)];
    const destPool = METRO_TAXI_STANDS.filter((s) => s.standId !== pickup.standId);
    const dest = destPool[Math.floor(Math.random() * destPool.length)];

    const route = this.navigator.findRoute(
      pickup.x,
      pickup.z,
      dest.x,
      dest.z,
      0,
      this.navigationManager.getRouteMode(),
    );
    const distMeters = Math.max(120, route.totalDistanceMeters);
    const baseFare = pickup.baseFare;
    const distanceFare = Math.round(distMeters * 0.42);
    const estimatedFare = baseFare + distanceFare;
    const tipBonus = Math.round(estimatedFare * 0.18);
    const etaSeconds = Math.max(15, route.estimatedTimeSeconds);

    this.requestCounter += 1;
    const tripId = `trip_${Date.now().toString(36)}_${this.requestCounter}`;
    const passengerName =
      PASSENGER_NAMES[(this.requestCounter + Math.floor(Math.random() * 5)) % PASSENGER_NAMES.length];
    const rating = Number((4.5 + Math.random() * 0.45).toFixed(1));

    const req: TaxiBookingRequest = {
      tripId,
      passengerName,
      passengerRating: rating,
      pickupStandId: pickup.standId,
      pickupName: pickup.name,
      destinationStandId: dest.standId,
      destinationName: dest.name,
      pickupX: pickup.x,
      pickupZ: pickup.z,
      pickupCurbX: pickup.curbX,
      pickupCurbZ: pickup.curbZ,
      destinationX: dest.x,
      destinationZ: dest.z,
      destinationCurbX: dest.curbX,
      destinationCurbZ: dest.curbZ,
      routeDistanceMeters: distMeters,
      estimatedFare,
      baseFare,
      tipBonus,
      etaSeconds,
      createdAtMs: this.simTimeMs,
      expiresAtMs: this.simTimeMs + 35000,
      status: 'REQUESTED',
      routeWaypoints: route.waypoints,
    };

    this.availableRequests = [req, ...this.availableRequests].slice(0, 3);
    return req;
  }

  public acceptRequest(
    tripId: string,
    vehicleX: number,
    vehicleZ: number,
    vehicleHeading = 0,
  ): boolean {
    if (this.activeBooking) return false;
    const idx = this.availableRequests.findIndex((r) => r.tripId === tripId);
    if (idx === -1) return false;

    const req = this.availableRequests[idx];
    this.availableRequests.splice(idx, 1);

    req.status = 'DRIVING_TO_PICKUP';
    this.activeBooking = req;
    this.boardingConfirmed = false;
    this.dropoffConfirmed = false;
    this.boardingSec = 0;
    this.unloadingSec = 0;
    this.collisionPenaltyCount = 0;

    this.passengerNpc = {
      visible: true,
      x: req.pickupCurbX,
      y: 0,
      z: req.pickupCurbZ,
      heading: Math.atan2(req.pickupX - req.pickupCurbX, req.pickupZ - req.pickupCurbZ),
      motionState: 'idle',
      waving: true,
    };

    this.syncNavigationTarget(vehicleX, vehicleZ);
    this.navigationManager.update(0.016, vehicleX, vehicleZ, vehicleHeading, 14);
    return true;
  }

  public rejectRequest(tripId: string): void {
    const idx = this.availableRequests.findIndex((r) => r.tripId === tripId);
    if (idx !== -1) {
      this.availableRequests[idx].status = 'REJECTED' as TaxiBookingRequest['status'];
      this.availableRequests.splice(idx, 1);
    }
  }

  public confirmPickup(
    vehicleX: number,
    vehicleZ: number,
  ): { ok: boolean; reason?: string } {
    const booking = this.activeBooking;
    if (!booking) {
      return { ok: false, reason: 'No active booking' };
    }
    if (
      booking.status !== 'DRIVING_TO_PICKUP' &&
      booking.status !== 'ARRIVED_AT_PICKUP' &&
      booking.status !== 'ACCEPTED'
    ) {
      return { ok: false, reason: 'Passenger already onboard' };
    }

    const dist = Math.hypot(vehicleX - booking.pickupX, vehicleZ - booking.pickupZ);
    if (dist > PICKUP_INTERACT_RADIUS_M) {
      return {
        ok: false,
        reason: `Drive within ${PICKUP_INTERACT_RADIUS_M} m of ${booking.pickupName} (${Math.round(dist)} m away)`,
      };
    }

    booking.status = 'ARRIVED_AT_PICKUP';
    this.boardingConfirmed = true;
    return { ok: true };
  }

  public confirmDropoff(
    vehicleX: number,
    vehicleZ: number,
  ): { ok: boolean; reason?: string } {
    const booking = this.activeBooking;
    if (!booking) {
      return { ok: false, reason: 'No active booking' };
    }
    if (
      booking.status !== 'PASSENGER_ONBOARD' &&
      booking.status !== 'DRIVING_TO_DESTINATION'
    ) {
      return { ok: false, reason: 'Pick up passenger first' };
    }

    const dist = Math.hypot(vehicleX - booking.destinationX, vehicleZ - booking.destinationZ);
    if (dist > DROPOFF_INTERACT_RADIUS_M) {
      return {
        ok: false,
        reason: `Drive within ${DROPOFF_INTERACT_RADIUS_M} m of ${booking.destinationName} (${Math.round(dist)} m away)`,
      };
    }

    this.dropoffConfirmed = true;
    return { ok: true };
  }

  public cancelActiveBooking(): void {
    if (!this.activeBooking) return;
    const cancelled = this.activeBooking;
    cancelled.status = 'CANCELLED';
    const cancelRecord: TaxiTripRecord = {
      tripId: cancelled.tripId,
      passengerName: cancelled.passengerName,
      pickupName: cancelled.pickupName,
      destinationName: cancelled.destinationName,
      distanceMeters: cancelled.routeDistanceMeters,
      fareEarned: 0,
      tipEarned: 0,
      xpEarned: 0,
      rating: 0,
      completedAt: new Date().toISOString(),
      vehicleId: this.activeVehicleId,
      status: 'cancelled',
    };
    this.tripHistory = [cancelRecord, ...this.tripHistory].slice(0, 25);

    this.activeBooking = null;
    this.boardingConfirmed = false;
    this.dropoffConfirmed = false;
    this.boardingSec = 0;
    this.unloadingSec = 0;
    this.passengerNpc.visible = false;
    this.dispatchCooldownSec = 1.6;
    this.restoreFreeWaypointOrIdle();
  }

  public update(
    dt: number,
    ctx: {
      vehicleX: number;
      vehicleY: number;
      vehicleZ: number;
      vehicleHeading: number;
      vehicleSpeedKmh: number;
      vehicleId: string;
      controlMode: ControlTargetMode;
      activeX?: number;
      activeZ?: number;
      activeHeading?: number;
      activeSpeedMs?: number;
      collisionHitIntensity?: number;
      fareMultiplier?: number;
    },
  ): void {
    this.simTimeMs += dt * 1000;
    this.activeVehicleId = ctx.vehicleId;
    this.activeFareMultiplier = ctx.fareMultiplier ?? 1;

    const trackX = ctx.activeX ?? ctx.vehicleX;
    const trackZ = ctx.activeZ ?? ctx.vehicleZ;
    const trackHeading = ctx.activeHeading ?? ctx.vehicleHeading;
    const trackSpeedMs = ctx.activeSpeedMs ?? ctx.vehicleSpeedKmh / 3.6;

    // 1. Expire old incoming requests
    if (this.availableRequests.length > 0) {
      this.availableRequests = this.availableRequests.filter((r) => {
        if (this.simTimeMs >= r.expiresAtMs) {
          r.status = 'EXPIRED';
          return false;
        }
        return true;
      });
    }

    // 2. Dispatch new requests while service is online and idle
    if (this.taxiServiceOnline && !this.activeBooking && this.availableRequests.length < 2) {
      this.dispatchCooldownSec -= dt;
      if (this.dispatchCooldownSec <= 0) {
        this.generateBookingNow(ctx.vehicleX, ctx.vehicleZ);
        this.dispatchCooldownSec = this.availableRequests.length === 0 ? 2.5 : 8.5;
      }
    }

    if (!this.activeBooking) {
      this.syncNavigationTarget(trackX, trackZ);
      this.navigationManager.update(dt, trackX, trackZ, trackHeading, trackSpeedMs);
      return;
    }

    const booking = this.activeBooking;

    if (
      (booking.status === 'PASSENGER_ONBOARD' || booking.status === 'DRIVING_TO_DESTINATION') &&
      (ctx.collisionHitIntensity ?? 0) > 0.25
    ) {
      this.collisionPenaltyCount += 1;
    }

    // Passenger Door world target (right/passenger side: local -X)
    const rx = Math.cos(ctx.vehicleHeading);
    const rz = -Math.sin(ctx.vehicleHeading);
    const doorX = ctx.vehicleX - rx * 1.45;
    const doorZ = ctx.vehicleZ - rz * 1.45;

    if (
      booking.status === 'ACCEPTED' ||
      booking.status === 'DRIVING_TO_PICKUP' ||
      booking.status === 'ARRIVED_AT_PICKUP'
    ) {
      const distToPickup = Math.hypot(
        ctx.vehicleX - booking.pickupX,
        ctx.vehicleZ - booking.pickupZ,
      );
      const insideRadius = distToPickup <= PICKUP_INTERACT_RADIUS_M;
      const slowEnough = ctx.vehicleSpeedKmh <= 25;

      if (insideRadius && slowEnough) {
        booking.status = 'ARRIVED_AT_PICKUP';

        if (this.boardingConfirmed) {
          this.boardingSec += dt;
          const t = Math.min(1, this.boardingSec / 1.2);

          this.passengerNpc.visible = true;
          this.passengerNpc.waving = false;
          this.passengerNpc.motionState = 'walk';
          this.passengerNpc.x = booking.pickupCurbX + (doorX - booking.pickupCurbX) * t;
          this.passengerNpc.z = booking.pickupCurbZ + (doorZ - booking.pickupCurbZ) * t;
          this.passengerNpc.y = ctx.vehicleY;
          this.passengerNpc.heading = Math.atan2(
            doorX - booking.pickupCurbX,
            doorZ - booking.pickupCurbZ,
          );

          if (this.boardingSec >= 1.2) {
            booking.status = 'DRIVING_TO_DESTINATION';
            this.boardingConfirmed = false;
            this.boardingSec = 0;
            this.unloadingSec = 0;
            this.passengerNpc.visible = false;
          }
        } else {
          // Arrived & waiting for player pickup interaction
          this.passengerNpc.visible = true;
          this.passengerNpc.waving = true;
          this.passengerNpc.motionState = 'idle';
          this.passengerNpc.x = booking.pickupCurbX;
          this.passengerNpc.z = booking.pickupCurbZ;
          this.passengerNpc.y = ctx.vehicleY;
          this.passengerNpc.heading = Math.atan2(
            ctx.vehicleX - booking.pickupCurbX,
            ctx.vehicleZ - booking.pickupCurbZ,
          );
        }
      } else {
        booking.status = 'DRIVING_TO_PICKUP';
        this.boardingConfirmed = false;
        this.boardingSec = 0;
        this.passengerNpc.visible = true;
        this.passengerNpc.waving = distToPickup < 75;
        this.passengerNpc.motionState = 'idle';
        this.passengerNpc.x = booking.pickupCurbX;
        this.passengerNpc.z = booking.pickupCurbZ;
        this.passengerNpc.y = 0;
        this.passengerNpc.heading = Math.atan2(
          ctx.vehicleX - booking.pickupCurbX,
          ctx.vehicleZ - booking.pickupCurbZ,
        );
      }

      this.syncNavigationTarget(trackX, trackZ);
      this.navigationManager.update(dt, trackX, trackZ, trackHeading, trackSpeedMs);
      return;
    }

    if (booking.status === 'PASSENGER_ONBOARD' || booking.status === 'DRIVING_TO_DESTINATION') {
      const distToDest = Math.hypot(
        ctx.vehicleX - booking.destinationX,
        ctx.vehicleZ - booking.destinationZ,
      );
      const insideRadius = distToDest <= DROPOFF_INTERACT_RADIUS_M;
      const slowEnough = ctx.vehicleSpeedKmh <= 25;

      if (insideRadius && slowEnough && this.dropoffConfirmed) {
        this.unloadingSec += dt;
        const t = Math.min(1, this.unloadingSec / 1.0);
        this.passengerNpc.visible = true;
        this.passengerNpc.waving = false;
        this.passengerNpc.motionState = 'walk';
        this.passengerNpc.x = doorX + (booking.destinationCurbX - doorX) * t;
        this.passengerNpc.z = doorZ + (booking.destinationCurbZ - doorZ) * t;
        this.passengerNpc.y = ctx.vehicleY;
        this.passengerNpc.heading = Math.atan2(
          booking.destinationCurbX - doorX,
          booking.destinationCurbZ - doorZ,
        );

        if (this.unloadingSec >= 1.0) {
          this.finalizeCompletedTrip(booking);
          return;
        }
      } else {
        if (!insideRadius) {
          this.dropoffConfirmed = false;
          this.unloadingSec = 0;
        }
        this.passengerNpc.visible = false;
      }

      this.syncNavigationTarget(trackX, trackZ);
      this.navigationManager.update(dt, trackX, trackZ, trackHeading, trackSpeedMs);
    }
  }

  private finalizeCompletedTrip(booking: TaxiBookingRequest): void {
    booking.status = 'COMPLETED';
    const rating = Number(
      Math.max(3.2, 5.0 - this.collisionPenaltyCount * 0.35).toFixed(1),
    );
    const tipEarned =
      this.collisionPenaltyCount === 0
        ? Math.round(booking.tipBonus * this.activeFareMultiplier)
        : Math.max(
            0,
            Math.round(
              (booking.tipBonus - this.collisionPenaltyCount * 15) * this.activeFareMultiplier,
            ),
          );
    const fareEarned = Math.round(booking.estimatedFare * this.activeFareMultiplier);
    const xpEarned = Math.round(55 + booking.routeDistanceMeters * 0.14);

    const record: TaxiTripRecord = {
      tripId: booking.tripId,
      passengerName: booking.passengerName,
      pickupName: booking.pickupName,
      destinationName: booking.destinationName,
      distanceMeters: booking.routeDistanceMeters,
      fareEarned,
      tipEarned,
      xpEarned,
      rating,
      completedAt: new Date().toISOString(),
      vehicleId: this.activeVehicleId,
      status: 'completed',
    };
    this.tripHistory = [record, ...this.tripHistory].slice(0, 25);

    this.onTripCompleted?.({
      tripId: booking.tripId,
      passengerName: booking.passengerName,
      pickupName: booking.pickupName,
      destinationName: booking.destinationName,
      distanceMeters: booking.routeDistanceMeters,
      fareEarned,
      tipEarned,
      xpEarned,
      rating,
      vehicleId: this.activeVehicleId,
    });

    this.activeBooking = null;
    this.boardingConfirmed = false;
    this.dropoffConfirmed = false;
    this.unloadingSec = 0;
    this.passengerNpc.motionState = 'idle';
    this.passengerNpc.visible = false;
    this.dispatchCooldownSec = 2.0;
    this.restoreFreeWaypointOrIdle();
  }

  private restoreFreeWaypointOrIdle(): void {
    if (this.freeWaypoint) {
      this.navigationManager.setTarget(
        {
          jobState: 'NO_ACTIVE_JOB',
          targetType: 'waypoint',
          targetLabel: this.freeWaypoint.label,
          bookingId: this.freeWaypoint.id,
          targetX: this.freeWaypoint.x,
          targetZ: this.freeWaypoint.z,
        },
        0,
        0,
      );
    } else {
      this.navigationManager.setTarget(
        {
          jobState: 'NO_ACTIVE_JOB',
          targetType: 'none',
          targetLabel: 'Free Roam',
          targetX: null,
          targetZ: null,
        },
        0,
        0,
      );
    }
  }

  private syncNavigationTarget(posX: number, posZ: number): void {
    const booking = this.activeBooking;
    if (!booking) {
      if (this.freeWaypoint) {
        this.navigationManager.setTarget(
          {
            jobState: 'NO_ACTIVE_JOB',
            targetType: 'waypoint',
            targetLabel: this.freeWaypoint.label,
            bookingId: this.freeWaypoint.id,
            targetX: this.freeWaypoint.x,
            targetZ: this.freeWaypoint.z,
          },
          posX,
          posZ,
        );
      } else {
        this.navigationManager.setTarget(
          {
            jobState: 'NO_ACTIVE_JOB',
            targetType: 'none',
            targetLabel: 'Free Roam',
            targetX: null,
            targetZ: null,
          },
          posX,
          posZ,
        );
      }
      return;
    }

    const isDropoffPhase =
      booking.status === 'PASSENGER_ONBOARD' ||
      booking.status === 'DRIVING_TO_DESTINATION';

    if (isDropoffPhase) {
      const distToDest = Math.hypot(posX - booking.destinationX, posZ - booking.destinationZ);
      const arrivedDest = distToDest <= DROPOFF_INTERACT_RADIUS_M;
      const jobState: NavigationJobState = arrivedDest
        ? 'ARRIVED_AT_DESTINATION'
        : 'NAVIGATING_TO_DESTINATION';

      this.navigationManager.setTarget(
        {
          jobState,
          targetType: 'destination',
          targetLabel: booking.destinationName,
          passengerName: booking.passengerName,
          bookingId: booking.tripId,
          targetX: booking.destinationX,
          targetZ: booking.destinationZ,
          pickupX: booking.pickupX,
          pickupZ: booking.pickupZ,
          destinationX: booking.destinationX,
          destinationZ: booking.destinationZ,
          canConfirmPickup: false,
          canConfirmDropoff: arrivedDest && !this.dropoffConfirmed,
        },
        posX,
        posZ,
      );
    } else {
      const distToPickup = Math.hypot(posX - booking.pickupX, posZ - booking.pickupZ);
      const arrivedPickup = booking.status === 'ARRIVED_AT_PICKUP' || distToPickup <= PICKUP_INTERACT_RADIUS_M;
      const jobState: NavigationJobState = arrivedPickup
        ? 'ARRIVED_AT_PICKUP'
        : 'NAVIGATING_TO_PICKUP';

      this.navigationManager.setTarget(
        {
          jobState,
          targetType: 'pickup',
          targetLabel: booking.pickupName,
          passengerName: booking.passengerName,
          bookingId: booking.tripId,
          targetX: booking.pickupX,
          targetZ: booking.pickupZ,
          pickupX: booking.pickupX,
          pickupZ: booking.pickupZ,
          destinationX: booking.destinationX,
          destinationZ: booking.destinationZ,
          canConfirmPickup: arrivedPickup && !this.boardingConfirmed,
          canConfirmDropoff: false,
        },
        posX,
        posZ,
      );
    }
  }

  public getSnapshot(): TaxiLifeSnapshot {
    const nav = this.navigationManager.getTelemetry();
    let statusText = 'No active booking — Open Phone Taxi App';
    let boardingPct = 0;

    if (this.activeBooking) {
      switch (this.activeBooking.status) {
        case 'ACCEPTED':
        case 'DRIVING_TO_PICKUP':
          statusText = `Drive to ${this.activeBooking.pickupName} to pick up ${this.activeBooking.passengerName}`;
          break;
        case 'ARRIVED_AT_PICKUP':
          if (this.boardingConfirmed) {
            statusText = `${this.activeBooking.passengerName} boarding taxi...`;
            boardingPct = Math.round((this.boardingSec / 1.2) * 100);
          } else {
            statusText = `ARRIVED at ${this.activeBooking.pickupName} — Pick up ${this.activeBooking.passengerName}`;
          }
          break;
        case 'PASSENGER_ONBOARD':
        case 'DRIVING_TO_DESTINATION':
          if (this.dropoffConfirmed && this.unloadingSec > 0) {
            statusText = `${this.activeBooking.passengerName} exiting at ${this.activeBooking.destinationName}...`;
            boardingPct = Math.round((this.unloadingSec / 1.0) * 100);
          } else if (nav.canConfirmDropoff) {
            statusText = `ARRIVED at ${this.activeBooking.destinationName} — Complete Dropoff`;
          } else {
            statusText = `Passenger onboard · Drive to ${this.activeBooking.destinationName}`;
          }
          break;
        default:
          break;
      }
    } else if (this.availableRequests.length > 0) {
      statusText = `${this.availableRequests.length} Taxi request(s) waiting in Phone App`;
    }

    return {
      taxiServiceOnline: this.taxiServiceOnline,
      activeBooking: this.activeBooking ? { ...this.activeBooking } : null,
      availableRequests: this.availableRequests.map((r) => ({ ...r })),
      tripHistory: [...this.tripHistory],
      navigationRoutePoints: nav.waypoints,
      nextTurnHint: nav.nextTurnText,
      routeDistanceRemainingM: nav.distanceRemainingMeters,
      passengerStatusText: statusText,
      passengerBoardingPct: boardingPct,
      canConfirmPickup: nav.canConfirmPickup,
      canConfirmDropoff: nav.canConfirmDropoff,
      passengerNpc: { ...this.passengerNpc },
      navigation: nav,
    };
  }
}
