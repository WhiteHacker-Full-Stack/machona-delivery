import { Children, ReactNode, createElement, isValidElement } from 'react';
import { Platform, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';

export type MapCoordinate = {
  latitude: number;
  longitude: number;
};

export type Region = MapCoordinate & {
  latitudeDelta: number;
  longitudeDelta: number;
};

export type MapPressEvent = {
  nativeEvent: {
    coordinate: MapCoordinate;
  };
};

type MapViewProps = {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  region?: Region;
  initialRegion?: Region;
  scrollEnabled?: boolean;
  onPress?: (event: MapPressEvent) => void;
  onRegionChangeComplete?: (region: Region) => void;
};

type MarkerProps = {
  coordinate: MapCoordinate;
  title?: string;
  description?: string;
  pinColor?: string;
};

type PolylineProps = {
  coordinates: MapCoordinate[];
  strokeColor?: string;
  strokeWidth?: number;
  lineDashPattern?: number[];
};

type CircleProps = {
  center: MapCoordinate;
  radius: number;
  strokeColor?: string;
  fillColor?: string;
};

type ExtractedMapData = {
  markers: MarkerProps[];
  circles: CircleProps[];
  polylines: PolylineProps[];
};

const nativeMaps = Platform.OS === 'web' ? null : require('react-native-maps');

const formatCoordinate = (value: number) => value.toFixed(4);
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const getActiveRegion = (region?: Region, initialRegion?: Region): Region => {
  return (
    region ??
    initialRegion ?? {
      latitude: 41.3111,
      longitude: 69.2797,
      latitudeDelta: 0.08,
      longitudeDelta: 0.08,
    }
  );
};

const getZoomFromRegion = (activeRegion: Region) =>
  clamp(Math.round(11 - Math.log(activeRegion.latitudeDelta || 0.08) / Math.LN2), 3, 17);

const extractChildren = (children: ReactNode): ExtractedMapData => {
  const markers: MarkerProps[] = [];
  const circles: CircleProps[] = [];
  const polylines: PolylineProps[] = [];

  Children.forEach(children, (child) => {
    if (!isValidElement(child)) {
      return;
    }

    if (child.type === Marker) {
      markers.push(child.props as MarkerProps);
      return;
    }

    if (child.type === Circle) {
      circles.push(child.props as CircleProps);
      return;
    }

    if (child.type === Polyline) {
      polylines.push(child.props as PolylineProps);
    }
  });

  return { markers, circles, polylines };
};

const buildLeafletDocument = (activeRegion: Region, mapData: ExtractedMapData) => {
  const payload = JSON.stringify({
    center: [activeRegion.latitude, activeRegion.longitude],
    zoom: getZoomFromRegion(activeRegion),
    markers: mapData.markers.map((marker) => ({
      latitude: marker.coordinate.latitude,
      longitude: marker.coordinate.longitude,
      title: marker.title ?? '',
      description: marker.description ?? '',
    })),
    circles: mapData.circles.map((circle) => ({
      latitude: circle.center.latitude,
      longitude: circle.center.longitude,
      radius: circle.radius,
      strokeColor: circle.strokeColor ?? '#2563eb',
      fillColor: circle.fillColor ?? 'rgba(37,99,235,0.16)',
    })),
    polylines: mapData.polylines.map((polyline) => ({
      coordinates: polyline.coordinates,
      strokeColor: polyline.strokeColor ?? '#2563eb',
      strokeWidth: polyline.strokeWidth ?? 4,
    })),
  });

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <link
      rel="stylesheet"
      href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
      integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY="
      crossorigin=""
    />
    <style>
      html, body, #map {
        height: 100%;
        margin: 0;
      }
      body {
        background: #0b1220;
      }
      .leaflet-container {
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      }
    </style>
  </head>
  <body>
    <div id="map"></div>
    <script
      src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"
      integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo="
      crossorigin=""
    ></script>
    <script>
      const config = ${payload};
      const map = L.map('map', { zoomControl: true, attributionControl: false }).setView(config.center, config.zoom);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19
      }).addTo(map);

      const bounds = [];

      config.markers.forEach((marker) => {
        const leafletMarker = L.marker([marker.latitude, marker.longitude]).addTo(map);
        const popup = [marker.title, marker.description].filter(Boolean).join('<br/>');
        if (popup) {
          leafletMarker.bindPopup(popup);
        }
        bounds.push([marker.latitude, marker.longitude]);
      });

      config.circles.forEach((circle) => {
        L.circle([circle.latitude, circle.longitude], {
          radius: circle.radius,
          color: circle.strokeColor,
          fillColor: circle.fillColor,
          fillOpacity: 0.25
        }).addTo(map);
        bounds.push([circle.latitude, circle.longitude]);
      });

      config.polylines.forEach((polyline) => {
        const line = L.polyline(
          polyline.coordinates.map((coordinate) => [coordinate.latitude, coordinate.longitude]),
          {
            color: polyline.strokeColor,
            weight: polyline.strokeWidth
          }
        ).addTo(map);
        line.getLatLngs().forEach((latLng) => bounds.push([latLng.lat, latLng.lng]));
      });

      if (bounds.length > 1) {
        map.fitBounds(bounds, { padding: [28, 28] });
      }
    </script>
  </body>
</html>`;
};

const WebMapView = ({
  children,
  style,
  region,
  initialRegion,
  onPress,
  onRegionChangeComplete,
}: MapViewProps) => {
  const activeRegion = getActiveRegion(region, initialRegion);
  const mapData = extractChildren(children);
  const mapDocument = buildLeafletDocument(activeRegion, mapData);

  const handlePress = () => {
    onRegionChangeComplete?.(activeRegion);
    onPress?.({
      nativeEvent: {
        coordinate: {
          latitude: activeRegion.latitude,
          longitude: activeRegion.longitude,
        },
      },
    });
  };

  return (
    <Pressable onPress={handlePress} style={[styles.webMap, style]}>
      <View style={styles.mapHeader}>
        <View>
          <Text style={styles.webMapTitle}>Live map</Text>
          <Text style={styles.webMapMeta}>
            {formatCoordinate(activeRegion.latitude)}, {formatCoordinate(activeRegion.longitude)}
          </Text>
        </View>
        <Text style={styles.webMapHint}>Bosib markaz nuqtani tanlang</Text>
      </View>
      {createElement('iframe', {
        title: 'Machona map',
        srcDoc: mapDocument,
        sandbox: 'allow-scripts allow-same-origin',
        style: styles.iframe as unknown as Record<string, string | number>,
      })}
      <View style={styles.overlay}>
        {mapData.circles.map((circle, index) => (
          <View key={`circle-${index}`} style={styles.badge}>
            <Text style={styles.badgeText}>Radius: {Math.round(circle.radius)} m</Text>
          </View>
        ))}
        {mapData.polylines.map((polyline, index) => (
          <View key={`polyline-${index}`} style={styles.badge}>
            <Text style={styles.badgeText}>Yo&apos;nalish: {polyline.coordinates.length} nuqta</Text>
          </View>
        ))}
        {mapData.markers.map((marker, index) => (
          <View key={`${marker.coordinate.latitude}-${marker.coordinate.longitude}-${index}`} style={styles.marker}>
            <View style={[styles.pin, marker.pinColor ? { backgroundColor: marker.pinColor } : null]} />
            <View style={styles.markerCopy}>
              {marker.title ? <Text style={styles.markerTitle}>{marker.title}</Text> : null}
              <Text style={styles.markerMeta}>
                {formatCoordinate(marker.coordinate.latitude)}, {formatCoordinate(marker.coordinate.longitude)}
              </Text>
              {marker.description ? <Text style={styles.markerDescription}>{marker.description}</Text> : null}
            </View>
          </View>
        ))}
      </View>
    </Pressable>
  );
};

export default function MapView(props: MapViewProps) {
  if (nativeMaps) {
    const NativeMapView = nativeMaps.default;
    return <NativeMapView {...props} />;
  }

  return <WebMapView {...props} />;
}

export const Marker = (props: MarkerProps) => {
  if (nativeMaps) {
    const NativeMarker = nativeMaps.Marker;
    return <NativeMarker {...props} />;
  }

  return (
    <View style={styles.marker}>
      <View style={[styles.pin, props.pinColor ? { backgroundColor: props.pinColor } : null]} />
      <View style={styles.markerCopy}>
        {props.title ? <Text style={styles.markerTitle}>{props.title}</Text> : null}
        <Text style={styles.markerMeta}>
          {formatCoordinate(props.coordinate.latitude)}, {formatCoordinate(props.coordinate.longitude)}
        </Text>
        {props.description ? <Text style={styles.markerDescription}>{props.description}</Text> : null}
      </View>
    </View>
  );
};

export const Polyline = (props: PolylineProps) => {
  if (nativeMaps) {
    const NativePolyline = nativeMaps.Polyline;
    return <NativePolyline {...props} />;
  }

  if (props.coordinates.length < 2) {
    return null;
  }

  return (
    <View style={styles.badge}>
      <Text style={styles.badgeText}>Yo&apos;nalish: {props.coordinates.length} nuqta</Text>
    </View>
  );
};

export const Circle = (props: CircleProps) => {
  if (nativeMaps) {
    const NativeCircle = nativeMaps.Circle;
    return <NativeCircle {...props} />;
  }

  return (
    <View style={styles.badge}>
      <Text style={styles.badgeText}>Radius: {Math.round(props.radius)} m</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  webMap: {
    minHeight: 220,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.2)',
    backgroundColor: '#0f1720',
    padding: 16,
    gap: 12,
    overflow: 'hidden',
  },
  mapHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  webMapTitle: {
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: '700',
  },
  webMapMeta: {
    color: '#94a3b8',
    fontSize: 13,
  },
  webMapHint: {
    color: '#64748b',
    fontSize: 12,
    lineHeight: 18,
    maxWidth: 140,
    textAlign: 'right',
  },
  iframe: {
    width: '100%',
    height: 240,
    borderWidth: 0,
    borderRadius: 18,
    backgroundColor: '#0b1220',
  },
  overlay: {
    gap: 8,
  },
  marker: {
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.06)',
    padding: 10,
    gap: 8,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  markerCopy: {
    flex: 1,
    gap: 2,
  },
  pin: {
    width: 10,
    height: 10,
    borderRadius: 999,
    backgroundColor: '#2563EB',
    marginTop: 5,
  },
  markerTitle: {
    color: '#f8fafc',
    fontSize: 13,
    fontWeight: '600',
  },
  markerMeta: {
    color: '#cbd5e1',
    fontSize: 12,
  },
  markerDescription: {
    color: '#94a3b8',
    fontSize: 12,
  },
  badge: {
    borderRadius: 999,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: 'rgba(37, 99, 235, 0.18)',
  },
  badgeText: {
    color: '#bfdbfe',
    fontSize: 12,
    fontWeight: '600',
  },
});
