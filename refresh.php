<?php
// Read-only price lookup. Installed separately. Only the fixed public pages below can be requested.
declare(strict_types=1);
ini_set('display_errors','0');
ini_set('serialize_precision','-1');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, max-age=0');
header('X-Content-Type-Options: nosniff');
$links=[
 'mtl'=>['https://www.circulairesquebec.com/iga?lang=en'],
 'nyc'=>['https://sbnyc.app/guides/chicken-breast-prices-manhattan','https://sbnyc.app/guides/pasta-prices-manhattan'],
 'lon'=>[], // Published list only. No automated retrieval on this source.
 'par'=>['https://flipini.com/promotions/paves-de-saumon-5017044-aldi'],
 'syd'=>[]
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
    if(!curl_exec($c)||curl_getinfo($c,CURLINFO_HTTP_CODE)!==200)return '';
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
        if(!preg_match('~IGA Québec flyer.{0,65}?\( *([A-Za-z]+ \d{1,2}, \d{4}) *[–-] *([A-Za-z]+ \d{1,2}, \d{4}) *\)~iu',$s,$days))return null;
        $from=dateISO($days[1],'F j, Y');$to=dateISO($days[2],'F j, Y');
        if(strtotime($to)-strtotime($from)>7*86400+3600)return null;
        $products=['berries'=>'Blackberries +170 *g','chicken'=>'FRESH BONELESS CHICKEN BREASTS','pasta'=>'Catelli Pasta [^$]{0,110}?375 *[–-] *454 *g'];
        if(!isset($products[$k]))return null;
        $expr='~'.$products[$k].' [^$]{0,230}?Starts [^$]{0,25}?\$ *(\d+\.\d\d) *\$ *(\d+\.\d\d)(.{0,65}?)Until [A-Za-z]+,? *([A-Za-z]+ \d{1,2})(.{0,85})~iu';
        if(!preg_match($expr,$s,$m)||preg_match('/(member price|card required|Buy \d|limit \d|multi.buy|coupon)/i',$m[5]))return null;
        if($k==='chicken'&&!preg_match('~/ *lb~i',$m[3]))return null;
        if(date('M j',strtotime($to))!==$m[4])return null;
        $p=(float)$m[1];$r=(float)$m[2];
    }elseif($city==='nyc'){
        $title=$k==='chicken'?'Wholesome Pantry All Natural Fresh Boneless Skinless Chicken Breasts':'Barilla Al Bronzo Organic N.380 Fusilloni Pasta, 1 lb';
        if(!preg_match('~'.preg_quote($title,'~').' Printed price *\$ *(\d+\.\d\d)'.($k==='chicken'?' */lb':'').' (.{1,185}?)Source observed ([A-Za-z]+ \d{1,2}, \d{4}) .{1,55}?Ad valid through ([A-Za-z]+ \d{1,2}, \d{4}) .{1,230}?Fairway Market Broadway *,? 2131 Broadway~i',$s,$m))return null;
        if(stripos($m[2],$k==='chicken'?'No condition information':'Limit 4')===false)return null;
        $p=(float)$m[1];$from=dateISO($m[3],'F j, Y');$to=dateISO($m[4],'F j, Y');
    }elseif($city==='par'){
        if(!preg_match('/Format 250 *G/i',$s)||!preg_match('~Pavés de Saumon est actuellement en promotion chez Aldi au prix de (\d+,\d\d) € au lieu de (\d+,\d\d) €~iu',$s,$m))return null;
        $months=array_flip(['','janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre']);
        if(!preg_match('~Du (\d+) (\p{L}+) (\d{4}) au (\d+) (\p{L}+) (\d{4})~u',$s,$dates)||!isset($months[$dates[2]],$months[$dates[5]]))return null;
        $from=dateISO($dates[1].' '.$months[$dates[2]].' '.$dates[3],'j n Y');$to=dateISO($dates[4].' '.$months[$dates[5]].' '.$dates[6],'j n Y');
        $p=(float)str_replace(',','.',$m[1]);$r=(float)str_replace(',','.',$m[2]);
    }
    if(!$from||!$to||$from>date('Y-m-d')||$to<date('Y-m-d')||strtotime($to)-strtotime($from)>40*86400||!$p||$p>200||($r!==null&&($r<=$p||$r>300)))return null;
    if($d['qty']<=0 || $p<0.15*$d['sale'] || $p>5*$d['sale'])return null;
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
    $f=$root.'/'.$id.'-v3.json';
    $lock=fopen($root.'/'.$id.'.lock','c');
    if(!$lock||!flock($lock,LOCK_EX|LOCK_NB)){http_response_code(503);exit('{}');}
    if(is_file($f)&&filemtime($f)>time()-3600){readfile($f);exit;}
    $result=['checked'=>gmdate('c'),'quotes'=>[],'pages'=>0];
    foreach($links[$id] as $url){
        $s=pageText($url);if(!$s)continue;
        $result['pages']++;
        foreach($loc['stores'] as $j=>$shop)foreach($shop['offers'] as $d){
            if(($d['source']??$shop['source'])!==$url)continue;
            $deal=extractQuote($id,$s,$d);
            if($deal)$result['quotes'][]=['shop'=>$j]+$deal;
        }
    }
    if(time()<strtotime('2026-12-14T00:00:00Z'))foreach(['mtl','nyc','lon','syd'] as $testCity){
        $diagnostic=$root.'/'.$testCity.'-checks.json';
        if(is_file($diagnostic)&&!is_link($diagnostic))unlink($diagnostic);
    }
    $json=json_encode($result,JSON_THROW_ON_ERROR);
    if(file_put_contents($f.'.tmp',$json)===strlen($json))rename($f.'.tmp',$f);
    echo $json;
} catch(Throwable $e){http_response_code(503);echo '{}';}
