<?php
// Read-only price lookup. Installed separately. Only the fixed public pages below can be requested.
declare(strict_types=1);
ini_set('display_errors','0');
ini_set('serialize_precision','-1');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, max-age=0');
header('X-Content-Type-Options: nosniff');
$links=[
 'mtl'=>['https://www.nutriprix.ca/en/deals'],
 'nyc'=>['https://sbnyc.app/guides/chicken-breast-prices-manhattan','https://sbnyc.app/guides/pasta-prices-manhattan'],
 'lon'=>['https://www.tesco.com/shop/en-GB/buylists/best-of-british/british-fish-meat-and-poultry/british-poultry?page=1'],
 'par'=>['https://flipini.com/promotions/paves-de-saumon-5017044-aldi'],
 'syd'=>['https://www.grocerywise.com.au/coles/specials/pasta-rice-legumes-grains']
];
function pageText(string $url): string {
    $c=curl_init($url);
    $body='';
    curl_setopt_array($c,[CURLOPT_FOLLOWLOCATION=>false,CURLOPT_CONNECTTIMEOUT=>3,CURLOPT_TIMEOUT=>6,
       CURLOPT_SSL_VERIFYHOST=>2,CURLOPT_SSL_VERIFYPEER=>true, CURLOPT_ENCODING=>'',
       CURLOPT_USERAGENT=>'FlyerToFork/1.0 (+https://arnaudjoakim.com/flyer-to-fork/)',
       CURLOPT_WRITEFUNCTION=>function($ch,$piece)use(&$body){
         if(strlen($body)+strlen($piece)>4500000)return 0;
         $body.=$piece;
         return strlen($piece);
       }]);
    $complete=curl_exec($c);
    $GLOBALS['stats'][]=['status'=>curl_getinfo($c,CURLINFO_HTTP_CODE),'error'=>curl_errno($c),'size'=>strlen($body)];
    if(!$complete||curl_getinfo($c,CURLINFO_HTTP_CODE)!==200)return '';
    $doc=new DOMDocument();
    if(!@$doc->loadHTML('<?xml encoding="UTF-8">'.$body,LIBXML_NONET|LIBXML_NOERROR|LIBXML_NOWARNING))return '';
    $xpath=new DOMXPath($doc);
    foreach($xpath->query('//script|//style|//noscript|//svg|//head') as $node)$node->parentNode->removeChild($node);
    $plain=html_entity_decode(strip_tags(str_replace('>','> ',$doc->saveHTML())),ENT_QUOTES|ENT_HTML5,'UTF-8');
    return trim((string)preg_replace('/\s+/u',' ',$plain));
}
function dateISO(string $v,string $fmt): string {
    $dt=DateTimeImmutable::createFromFormat('!'.$fmt,$v);
    return $dt?$dt->format('Y-m-d'):'';
}
function extractQuote(string $city,string $s,array $d): ?array {
    $k=$d['key'];$p=null;$r=null;$from='';$to='';
    if($city==='mtl'){
        if(!preg_match('/flyers of ([A-Za-z]+ \d{1,2}, \d{4})/i',$s,$day))return null;
        $from=dateISO($day[1],'F j, Y');
        if(!$from||date('N',strtotime($from))!='4')return null;
        $to=date('Y-m-d',strtotime($from.' +6 days'));
        $match=['kale'=>'Organic green kale \(unité\) . Avril','steak'=>'Sterling Silver top sirloin steak \(1lb\) . IGA','oil'=>'Gallo extra virgin olive oil \(1L\) . IGA','leek'=>'Sliced Leek \(250g\) . Metro','shrimp'=>'Cooked peeled northern shrimp \(1lb\) . Metro'];
        if(!isset($match[$k])||!preg_match('~'.$match[$k].' *: *\$ *(\d+\.\d\d) instead of \$ *(\d+\.\d\d)~iu',$s,$m))return null;
        $p=(float)$m[1];$r=(float)$m[2];
    }elseif($city==='lon'){
        if(!preg_match('~Tesco Chicken Breast Mini Fillets 650g [^£]{0,120}£ *(\d+\.\d\d) Clubcard Price [^£]{0,50}Offer valid for delivery from (\d\d/\d\d/\d{4}) until (\d\d/\d\d/\d{4}) £ *(\d+\.\d\d)~i',$s,$m))return null;
        $p=(float)$m[1];$r=(float)$m[4];$from=dateISO($m[2],'d/m/Y');$to=dateISO($m[3],'d/m/Y');
    }elseif($city==='syd'){
        if(!preg_match('~(\d{1,2})\s*[–-]\s*(\d{1,2}) ([A-Z][a-z]{2}) (\d{4}) catalogue~',$s,$days))return null;
        $from=dateISO($days[1].' '.$days[3].' '.$days[4],'j M Y');$to=dateISO($days[2].' '.$days[3].' '.$days[4],'j M Y');
        if(!preg_match('~'.preg_quote($d['product'],'~').'\s*Save *\$ *(\d+\.\d\d) *\$ *(\d+\.\d\d) *\$ *(\d+\.\d\d) */ *100g~i',$s,$m))return null;
        $p=(float)$m[2];$r=round($p+(float)$m[1],2);
        if(abs($p*100/$d['qty']-(float)$m[3])>.006)return null;
    }elseif($city==='nyc'){
        $title=$k==='chicken'?'Wholesome Pantry All Natural Fresh Boneless Skinless Chicken Breasts':'Barilla Al Bronzo Organic N.380 Fusilloni Pasta, 1 lb';
        if(!preg_match('~'.preg_quote($title,'~').' Printed price *\$ *(\d+\.\d\d)'.($k==='chicken'?' */lb':'').' (.{1,185}?)Source observed ([A-Za-z]+ \d{1,2}, \d{4}) .{1,55}?Ad valid through ([A-Za-z]+ \d{1,2}, \d{4}) .{1,230}?Fairway Market Broadway,? 2131 Broadway~i',$s,$m))return null;
        if(stripos($m[2],$k==='chicken'?'No condition information':'Limit 4')===false)return null;
        $p=(float)$m[1];$from=dateISO($m[3],'F j, Y');$to=dateISO($m[4],'F j, Y');
    }elseif($city==='par'){
        if(!preg_match('/Format 250 *G/i',$s)||!preg_match('~Pavés de Saumon est actuellement en promotion chez Aldi au prix de (\d+,\d\d) € au lieu de (\d+,\d\d) €~iu',$s,$m))return null;
        if(!preg_match('~Du (\d+) décembre (\d{4}) au (\d+) décembre (\d{4})~iu',$s,$dates))return null;
        $from=dateISO($dates[1].' 12 '.$dates[2],'j m Y');$to=dateISO($dates[3].' 12 '.$dates[4],'j m Y');
        $p=(float)str_replace(',','.',$m[1]);$r=(float)str_replace(',','.',$m[2]);
    }
    if(!$from||!$to||$from>date('Y-m-d')||$to<date('Y-m-d')||strtotime($to)-strtotime($from)>40*86400||!$p||$p>200||($r!==null&&($r<=$p||$r>300)))return null;
    return ['key'=>$k,'sale'=>$p,'regular'=>$r,'from'=>$from,'to'=>$to];
}
try {
    $id=$_GET['city']??'';
    if(!is_string($id)||!isset($links[$id])||$_SERVER['REQUEST_METHOD']!=='GET'){http_response_code(400);exit('{}');}
    $all=json_decode(file_get_contents(__DIR__.'/offers.json'),true,32,JSON_THROW_ON_ERROR)['markets'];
    $loc=null;
    foreach($all as $m)if($m['id']===$id)$loc=$m;
    if(!$loc)throw new RuntimeException();
    date_default_timezone_set($loc['zone']);
    $root=dirname(__DIR__,2).'/.fork-cache';
    if(is_link($root)||(!is_dir($root)&&!mkdir($root,0700)))throw new RuntimeException();
    $f=$root.'/'.$id.'-v2.json';
    $lock=fopen($root.'/'.$id.'.lock','c');
    if(!$lock||!flock($lock,LOCK_EX|LOCK_NB)){http_response_code(503);exit('{}');}
    if(is_file($f)&&filemtime($f)>time()-3600){readfile($f);exit;}
    $result=['checked'=>gmdate('c'),'quotes'=>[],'pages'=>0];
    foreach($links[$id] as $url){
        $s=pageText($url);
        $evidence=['id'=>$id,'request'=>end($GLOBALS['stats']),'length'=>strlen($s)];
        if($s){
            if($id==='mtl')$markers=['flyers of','Montreal','Sterling Silver top sirloin steak','Sliced Leek','circulaires du','Gallo extra','Organic green kale'];
            elseif($id==='nyc')$markers=['Wholesome Pantry All Natural Fresh Boneless','Barilla Al Bronzo Organic N.380','Printed price','Ad valid through','December 17'];
            elseif($id==='syd')$markers=['Nice Rice Australian Medium','Rummo Pasta Penne','Dec 2026 catalogue'];
            elseif($id==='lon')$markers=['Chicken Breast Mini Fillets 650g','Offer valid for delivery'];
            else $markers=[];
            foreach($markers as $marker){
                $pos=stripos($s,$marker);
                if($pos!==false)$evidence['fragments'][$marker]=substr($s,$pos,($id==='nyc'||$id==='lon')?390:110);
            }
        }
        $checks[]=$evidence;
        if(!$s)continue;
        $result['pages']++;
        foreach($loc['stores'] as $j=>$shop)foreach($shop['offers'] as $d){
            if(($d['source']??$shop['source'])!==$url)continue;
            $deal=extractQuote($id,$s,$d);
            if($deal)$result['quotes'][]=['shop'=>$j]+$deal;
        }
    }
    if(time()<strtotime('2026-12-14T00:00:00Z'))file_put_contents($root.'/'.$id.'-checks.json',json_encode($checks,JSON_INVALID_UTF8_SUBSTITUTE|JSON_UNESCAPED_UNICODE));
    $json=json_encode($result,JSON_THROW_ON_ERROR);
    if(file_put_contents($f.'.tmp',$json)===strlen($json))rename($f.'.tmp',$f);
    echo $json;
} catch(Throwable $e){http_response_code(503);echo '{}';}
