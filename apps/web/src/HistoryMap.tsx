import { useEffect, useRef, useState } from 'react';
import { Map, ScaleControl, setWorkerUrl, type GeoJSONSource, type StyleSpecification } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import type { FeatureCollection, LineString, Point } from 'geojson';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { Camera, HistoricalPlace } from './atlas';

setWorkerUrl(workerUrl);

function graticule(): FeatureCollection<LineString> {
  const features: FeatureCollection<LineString>['features'] = [];
  for (let lng = -180; lng <= 180; lng += 10) features.push({type:'Feature', properties:{}, geometry:{type:'LineString', coordinates:[[lng,-70],[lng,75]]}});
  for (let lat = -60; lat <= 70; lat += 10) features.push({type:'Feature', properties:{}, geometry:{type:'LineString', coordinates:[[-180,lat],[180,lat]]}});
  return { type:'FeatureCollection', features };
}

const emptyPoints: FeatureCollection<Point> = {type:'FeatureCollection', features:[]};
const mapStyle: StyleSpecification = {
  version: 8,
  sources: {
    land: {type:'geojson', data:'/atlas/land.geojson'},
    lakes: {type:'geojson', data:'/atlas/lakes.geojson'},
    rivers: {type:'geojson', data:'/atlas/rivers.geojson'},
    grid: {type:'geojson', data:graticule()},
    places: {type:'geojson', data:emptyPoints},
  },
  layers: [
    {id:'ocean', type:'background', paint:{'background-color':'#102730'}},
    {id:'land-fill', type:'fill', source:'land', paint:{'fill-color':'#28413f'}},
    {id:'coast', type:'line', source:'land', paint:{'line-color':'#54716a','line-width':0.8}},
    {id:'grid-lines',type:'line',source:'grid',paint:{'line-color':'#75918a','line-opacity':0.12,'line-width':0.7,'line-dasharray':[3,4]}},
    {id:'lakes-fill',type:'fill',source:'lakes',paint:{'fill-color':'#17363e'}},
    {id:'river-lines',type:'line',source:'rivers',paint:{'line-color':'#658e89','line-opacity':0.65,'line-width':['interpolate',['linear'],['zoom'],2,0.35,6,1.5,10,2]}},
    {id:'place-halo',type:'circle',source:'places',paint:{'circle-radius':['interpolate',['linear'],['zoom'],2,5,7,9],'circle-color':'#e7b879','circle-opacity':0.1}},
    {id:'place-points',type:'circle',source:'places',paint:{'circle-radius':['interpolate',['linear'],['zoom'],2,2,5,3.5,8,5],'circle-color':'#efbd78','circle-stroke-color':'#142b30','circle-stroke-width':1.2}},
    {id:'place-labels',type:'symbol',source:'places',layout:{'text-field':['get','name'],'text-font':['PingFang SC','Microsoft YaHei','Arial'],'text-size':['interpolate',['linear'],['zoom'],2,10,5,12,8,15],'text-offset':[0,0.85],'text-anchor':'top','text-padding':6,'text-max-width':8},paint:{'text-color':'#ede5d3','text-halo-color':'#203733','text-halo-width':1.5}},
    {id:'selected-halo',type:'circle',source:'places',filter:['==',['get','id'],''],paint:{'circle-radius':13,'circle-color':'#efbd78','circle-opacity':0.17,'circle-stroke-color':'#f0c38b','circle-stroke-width':1}},
    {id:'selected-point',type:'circle',source:'places',filter:['==',['get','id'],''],paint:{'circle-radius':5,'circle-color':'#fff0d8','circle-stroke-color':'#cc975b','circle-stroke-width':2}},
  ],
};

interface Props {
  places: HistoricalPlace[];
  selected: string;
  camera: Camera;
  labels: boolean;
  onSelect: (id:string)=>void;
  onCamera: (camera:Camera)=>void;
}

export function HistoryMap({places,selected,camera,labels,onSelect,onCamera}:Props) {
  const container=useRef<HTMLDivElement>(null);
  const mapRef=useRef<Map|null>(null);
  const stoppingCamera=useRef(false);
  const latest=useRef({places,selected,camera,labels,onSelect,onCamera});
  latest.current={places,selected,camera,labels,onSelect,onCamera};
  const [ready,setReady]=useState(false);
  const [failure,setFailure]=useState(false);

  useEffect(()=>{
    if(!container.current) return;
    setReady(false);
    setFailure(false);
    let map:Map;
    try {
      map=new Map({container:container.current,style:mapStyle,center:[latest.current.camera.lng,latest.current.camera.lat],zoom:latest.current.camera.zoom,minZoom:2,maxZoom:10,renderWorldCopies:false,attributionControl:false,dragRotate:false,pitchWithRotate:false,canvasContextAttributes:{antialias:true}});
    } catch(error) { console.error('历史地图初始化失败',error); setFailure(true); return; }
    mapRef.current=map;
    map.addControl(new ScaleControl({maxWidth:110,unit:'metric'}),'bottom-right');
    map.on('load',()=>setReady(true));
    map.on('error',(event)=>{console.error('历史地图加载失败',event.error);setFailure(true);});
    map.on('moveend',(event)=>{
      if(stoppingCamera.current || 'atlasCamera' in event) return;
      const center=map.getCenter();
      latest.current.onCamera({lng:Number(center.lng.toFixed(4)),lat:Number(center.lat.toFixed(4)),zoom:Number(map.getZoom().toFixed(2))});
    });
    map.on('click','place-points',(event)=>{
      const id=event.features?.[0]?.properties?.id;
      if(typeof id==='string') latest.current.onSelect(id);
    });
    map.on('click','place-labels',(event)=>{
      const id=event.features?.[0]?.properties?.id;
      if(typeof id==='string') latest.current.onSelect(id);
    });
    map.on('mouseenter','place-points',()=>{map.getCanvas().style.cursor='pointer';});
    map.on('mouseleave','place-points',()=>{map.getCanvas().style.cursor='';});
    const observer=new ResizeObserver(()=>map.resize());
    observer.observe(container.current);
    return ()=>{observer.disconnect();map.remove();mapRef.current=null;};
  },[]);

  useEffect(()=>{
    const map=mapRef.current;
    if(!map || !ready) return;
    const features:FeatureCollection<Point>={type:'FeatureCollection',features:places.map(place=>({type:'Feature',properties:{id:place.id,name:place.name},geometry:{type:'Point',coordinates:[place.longitude,place.latitude]}}))};
    (map.getSource('places') as GeoJSONSource).setData(features);
  },[places,ready]);

  useEffect(()=>{
    const map=mapRef.current;
    if(!map || !ready) return;
    map.setFilter('selected-halo',['==',['get','id'],selected]);
    map.setFilter('selected-point',['==',['get','id'],selected]);
    map.setLayoutProperty('place-labels','visibility',labels?'visible':'none');
  },[selected,labels,ready]);

  useEffect(()=>{
    const map=mapRef.current;
    if(!map) return;
    const center=map.getCenter();
    if(Math.abs(center.lng-camera.lng)>0.001 || Math.abs(center.lat-camera.lat)>0.001 || Math.abs(map.getZoom()-camera.zoom)>0.02) {
      stoppingCamera.current=true;
      map.stop();
      stoppingCamera.current=false;
      map.easeTo({center:[camera.lng,camera.lat],zoom:camera.zoom,duration:window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:650},{atlasCamera:true});
    }
  },[camera]);

  return <div className="map-stage"><div ref={container} className="map-canvas" aria-label="可缩放和平移的历史地图" />
    {failure && <div className="map-status" role="status">底图加载遇到问题，请刷新页面重试。</div>}
    <div className="map-tools" aria-label="地图工具">
      <button type="button" aria-label="放大地图" title="放大" onClick={()=>mapRef.current?.zoomIn()}>＋</button>
      <button type="button" aria-label="缩小地图" title="缩小" onClick={()=>mapRef.current?.zoomOut()}>−</button>
    </div>
  </div>;
}
