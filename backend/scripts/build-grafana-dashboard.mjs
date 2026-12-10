import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../infra/grafana/dashboards');
const datasource={type:'prometheus',uid:'his-prometheus'};
const query=(expr,legendFormat='',instant=false)=>({refId:'A',expr,legendFormat,instant,range:!instant,editorMode:'code'});
function panel(id,title,type,gridPos,expr,{unit='short',legend='',description='',thresholds,options={},instant=false}={}){
 return {id,title,type,gridPos,datasource,description,targets:[query(expr,legend,instant)],fieldConfig:{defaults:{unit,decimals:0,noValue:'Chưa có dữ liệu',color:{mode:'palette-classic'},thresholds:thresholds||{mode:'absolute',steps:[{color:'blue',value:null}]},custom:type==='timeseries'?{drawStyle:'line',lineInterpolation:'smooth',lineWidth:2,fillOpacity:12,showPoints:'never',axisPlacement:'auto'}:{}},overrides:[]},options:type==='stat'?{colorMode:'value',graphMode:'area',textMode:'auto',reduceOptions:{calcs:['lastNotNull'],values:false},...options}:type==='timeseries'?{legend:{displayMode:'list',placement:'bottom',showLegend:true},tooltip:{mode:'multi',sort:'desc'},...options}:options};
}
const panels=[
 panel(1,'Tiếp nhận hôm nay','stat',{x:0,y:0,w:6,h:4},'his_reception_today',{description:'Số đợt tiếp nhận kể từ 00:00 giờ Việt Nam; lấy từ cơ sở dữ liệu HIS.'}),
 panel(2,'Người bệnh đang chờ khám','stat',{x:6,y:0,w:6,h:4},'sum(his_queue_waiting)',{description:'Các đợt chưa đóng ở trạng thái Chờ khám, gồm cả các ngày trước.',thresholds:{mode:'absolute',steps:[{color:'blue',value:null},{color:'orange',value:10},{color:'red',value:25}]}}),
 panel(3,'Giường đang sử dụng','stat',{x:12,y:0,w:6,h:4},'his_beds_used',{description:'Đợt nội trú chưa đóng và đã có giường. Danh mục đồ án gồm 6 giường.'}),
 panel(4,'Thu dịch vụ hôm nay','stat',{x:18,y:0,w:6,h:4},'sum(his_payments_today_vnd)',{unit:'currencyVND',description:'Tổng tiền thu thêm của phiếu PAYMENT trong ngày; không gồm tạm ứng, phần đối trừ tạm ứng hay hoàn tiền. Môi trường đồ án/sandbox.'}),
 panel(5,'Hàng đợi theo phòng khám','timeseries',{x:0,y:4,w:12,h:8},'his_queue_waiting',{legend:'{{room}}',description:'Diễn biến số người bệnh đang chờ theo các lần lấy mẫu, không phải thời gian chờ dự đoán.'}),
 panel(6,'Cận lâm sàng đang xử lý','timeseries',{x:12,y:4,w:12,h:8},'his_clinical_pending',{legend:'{{kind}}',description:'LAB: xét nghiệm; IMAGING: chẩn đoán hình ảnh; PROCEDURE: thủ thuật. Chưa hoàn tất hoặc hủy.'}),
 panel(7,'Thu dịch vụ theo phương thức','bargauge',{x:0,y:12,w:12,h:7},'his_payments_today_vnd',{unit:'currencyVND',legend:'{{method}}',instant:true,description:'Số thu thêm của phiếu thanh toán trong ngày theo tiền mặt, MoMo, VNPay và chuyển khoản cũ.',options:{orientation:'horizontal',displayMode:'gradient',reduceOptions:{calcs:['lastNotNull'],values:false},showUnfilled:true}}),
 panel(8,'Giao dịch trực tuyến cần xử lý','timeseries',{x:12,y:12,w:12,h:7},'his_online_pending',{legend:'{{provider}}',description:'Giao dịch đang tạo, chờ xác minh hoặc cần đối soát. Không đồng nghĩa với đã thu tiền.'}),
 panel(9,'Người bệnh đang phục vụ','stat',{x:0,y:19,w:6,h:4},'his_encounters_active'),
 panel(10,'Số dư tạm ứng đang giữ','stat',{x:6,y:19,w:6,h:4},'his_deposits_balance_vnd',{unit:'currencyVND'}),
 panel(11,'Kết nối thu thập dữ liệu','stat',{x:12,y:19,w:6,h:4},'(min(up{job="his"}) or vector(0)) * (min(his_metrics_collection_up) or vector(0))',{thresholds:{mode:'absolute',steps:[{color:'red',value:null},{color:'green',value:1}]},description:'1 = Prometheus truy cập được backend và lần lấy dữ liệu nghiệp vụ gần nhất thành công; 0 = gián đoạn.'}),
 panel(12,'Độ trễ dữ liệu','stat',{x:18,y:19,w:6,h:4},'time() - his_sample_last_success_unixtime',{unit:'s',description:'Số giây kể từ lần lấy dữ liệu HIS thành công gần nhất. Dữ liệu chưa được thu thập sẽ hiển thị No data.',thresholds:{mode:'absolute',steps:[{color:'green',value:null},{color:'orange',value:30},{color:'red',value:60}]}}),
];
for(const p of panels)if(p.type==='stat')p.fieldConfig.defaults.color={mode:'thresholds'};
panels.find(p=>p.id===11).fieldConfig.defaults.mappings=[{type:'value',options:{'0':{text:'Gián đoạn',color:'red'},'1':{text:'Hoạt động',color:'green'}}}];
fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(path.join(dir,'his-operations.json'),JSON.stringify({uid:'his-operations',title:'HIS One · Vận hành trực tuyến',description:'Chỉ số tổng hợp từ PostgreSQL qua backend / Prometheus. Không đưa định danh người bệnh vào metric.',schemaVersion:40,version:1,timezone:'Asia/Ho_Chi_Minh',editable:false,refresh:'10s',time:{from:'now-1h',to:'now'},timepicker:{refresh_intervals:['10s','30s','1m'],time_options:['1h','6h','24h','7d']},tags:['HIS','operations','sandbox'],annotations:{list:[]},panels},null,2));
console.log('Đã tạo dashboard Grafana gồm '+panels.length+' panel.');
