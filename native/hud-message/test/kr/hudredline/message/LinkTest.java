package kr.hudredline.message;
import android.content.*; import android.os.*; import java.io.*; import java.util.*;
import org.json.*; import org.junit.*; import org.junit.runner.RunWith; import org.robolectric.*; import org.robolectric.annotation.*;
import static org.junit.Assert.*;
/** (1.9) The battery and the weather to the car. OUT=file: what the car gets, for tests/cluster_redline/phone-link.test.js. */
@RunWith(RobolectricTestRunner.class) @Config(sdk=34,manifest=Config.NONE)
public class LinkTest {
 private Context c; private final List<JSONObject> car=new ArrayList<>(); private final List<String> web=new ArrayList<>();
 private JSONObject says; private int code; private boolean net=true;
 // as open-meteo.com/en/docs describes it, unixtime; 2026-12-25 05:00 UTC: 14:00 in Korea
 private static final long T=1798174800L;
 private static String answer(){StringBuilder t=new StringBuilder(),mm=new StringBuilder(),cm=new StringBuilder(),p=new StringBuilder();for(int i=0;i<14;i++){String k=i==0?"":",";t.append(k).append(T+i*3600);mm.append(k).append(i==2?"0.6":i==3?"1.2":"0.0");cm.append(k).append("0.0");p.append(k).append(i==5?"null":i==2||i==3?"80":"5");}
  return "{\"latitude\":37.5,\"longitude\":127.0,\"utc_offset_seconds\":0,\"current_units\":{\"time\":\"unixtime\"},\"current\":{\"time\":"+T+",\"interval\":900,\"temperature_2m\":6.3,\"weather_code\":3},\"hourly\":{\"time\":["+t+"],\"precipitation\":["+mm+"],\"snowfall\":["+cm+"],\"precipitation_probability\":["+p+"]}}";}
 private final Link.Ask ask=new Link.Ask(){@Override public int car(JSONObject o,JSONObject[] a){car.add(o);a[0]=code==Car.OK?says:null;return code;} @Override public String web(String u)throws IOException{web.add(u);if(!net)throw new IOException();return answer();}};
 @Before public void up()throws Exception{c=RuntimeEnvironment.getApplication();Car.prefs(c).edit().clear().commit();code=Car.OK;says=new JSONObject().put("weather",false);Link.round(c,ask);Link.again();car.clear();web.clear();
  c.sendStickyBroadcast(new Intent(Intent.ACTION_BATTERY_CHANGED).putExtra(BatteryManager.EXTRA_LEVEL,31).putExtra(BatteryManager.EXTRA_SCALE,200).putExtra(BatteryManager.EXTRA_PLUGGED,0));}
 private JSONObject at(double la,double lo)throws Exception{return new JSONObject().put("weather",true).put("lat",la).put("lon",lo);}
 @Test public void off()throws Exception{assertEquals(Car.OK,Link.round(c,ask));assertEquals(Link.OFF,Link.said);assertTrue("nothing asked of the internet",web.isEmpty());assertEquals(1,car.size());assertEquals("{\"p\":16,\"charging\":false}",car.get(0).getJSONObject("battery").toString());
  Car.prefs(c).edit().putBoolean("battery",false).commit();Link.round(c,ask);assertEquals("no news, but its charge","{\"p\":16,\"charging\":false,\"quiet\":true}",car.get(1).getJSONObject("battery").toString());assertTrue(Link.lastBattery(c),Link.lastBattery(c).startsWith("16%, "));}
 /** (1.35) Told as it changes while with the car; an alarm for a phone that sleeps, none away from the car. */
 @Test public void changes()throws Exception{org.robolectric.shadows.ShadowLooper m=org.robolectric.shadows.ShadowLooper.shadowMainLooper();org.robolectric.shadows.ShadowAlarmManager a=Shadows.shadowOf(c.getSystemService(android.app.AlarmManager.class));Link l=new Link(c);Car.here=true;Car.state=Car.OK;Car.asked=0;Link.round(c,ask);says=at(37.55,127.05);Link.round(c,ask);
  l.listen();m.idleFor(java.time.Duration.ofSeconds(5));int n=Car.asked;assertTrue(n>=1);assertEquals(1,a.getScheduledAlarms().size());level(30,0);m.idleFor(java.time.Duration.ofSeconds(2));assertEquals(n+1,Car.asked);level(30,0);m.idleFor(java.time.Duration.ofSeconds(2));assertEquals("the same: not again",n+1,Car.asked);level(30,1);m.idleFor(java.time.Duration.ofSeconds(2));assertEquals("charging",n+2,Car.asked);
  Car.state=Car.NO_WIFI;m.idleFor(java.time.Duration.ofMinutes(20));assertEquals(0,a.getScheduledAlarms().size());n=Car.asked;level(20,0);m.idleFor(java.time.Duration.ofSeconds(5));assertEquals("away: not told",n,Car.asked);l.close();level(10,0);m.idleFor(java.time.Duration.ofSeconds(5));assertEquals(n,Car.asked);Car.here=false;}
 private void level(int p,int plug){c.sendStickyBroadcast(new Intent(Intent.ACTION_BATTERY_CHANGED).putExtra(BatteryManager.EXTRA_LEVEL,p*2).putExtra(BatteryManager.EXTRA_SCALE,200).putExtra(BatteryManager.EXTRA_PLUGGED,plug));}
 @Test public void noPlace()throws Exception{says=new JSONObject().put("weather",true);Link.round(c,ask);assertEquals(Link.NO_PLACE,Link.said);assertTrue(web.isEmpty());code=Car.UNREACHABLE;assertEquals(Car.UNREACHABLE,Link.round(c,ask));}
 @Test public void got()throws Exception{says=at(37.55,127.05);Locale.setDefault(Locale.GERMANY);Link.round(c,ask);assertEquals(Link.GOT,Link.said);assertEquals(1,web.size());assertTrue(web.get(0),web.get(0).contains("latitude=37.55&longitude=127.05&"));
  JSONObject w=car.get(1).getJSONObject("weather");assertEquals(3,w.getInt("code"));assertEquals(6.3,w.getDouble("temp"),0);assertEquals(14,w.getJSONArray("hours").length());assertEquals("{\"e\":"+(T+7200)+"000,\"mm\":0.6,\"cm\":0,\"p\":80}",w.getJSONArray("hours").getJSONObject(2).toString());assertTrue(w.getJSONArray("hours").getJSONObject(5).isNull("p"));
  String out=System.getenv("OUT");if(out!=null)try(Writer o=new OutputStreamWriter(new FileOutputStream(out),"UTF-8")){o.write(car.get(1).put("id","1").toString()+"\n");}
  Link.round(c,ask);assertEquals("fresh: not again",1,web.size());assertEquals(3,car.size());assertFalse(car.get(2).has("weather"));
  Link.again();Link.round(c,ask);assertEquals("told again, not fetched again",1,web.size());assertTrue(car.get(4).has("weather"));
  says=at(38.2,128.6);Link.round(c,ask);assertEquals("moved, but fetched a moment ago",1,web.size());SystemClock.setCurrentTimeMillis(System.currentTimeMillis());}
 @Test public void parts()throws Exception{says=at(37.55,127.05);Car.prefs(c).edit().putBoolean("weather",false).commit();Link.round(c,ask);JSONObject w=car.get(1).getJSONObject("weather");assertFalse(w.has("code"));assertEquals(14,w.getJSONArray("hours").length());
  Car.prefs(c).edit().putBoolean("weather",true).putBoolean("rain",false).commit();Link.again();Link.round(c,ask);w=car.get(3).getJSONObject("weather");assertTrue(w.has("code"));assertEquals(0,w.getJSONArray("hours").length());
  Car.prefs(c).edit().putBoolean("weather",false).commit();Link.round(c,ask);assertEquals(Link.OFF,Link.said);assertEquals(5,car.size());}
 /** (1.10) The car answers a minute and a half after its Wi-Fi: found within 10 s, and what waited is sent then. */
 @Test public void soonFound()throws Exception{org.robolectric.shadows.ShadowLooper m=org.robolectric.shadows.ShadowLooper.shadowMainLooper();int[] told={0};Link l=new Link(c);l.met=()->told[0]++;Car.here=true;Car.state=Car.UNREACHABLE;Car.asked=0;
  assertNull(Link.lastTimes(c));l.listen();l.wifi();l.soon(1000);assertTrue(Link.lastTimes(c),Link.lastTimes(c).endsWith("기다리는 중"));m.idleFor(java.time.Duration.ofSeconds(90));assertTrue(""+Car.asked,Car.asked>=11&&Car.asked<=16);assertEquals(0,told[0]);
  Link.round(c,ask);Car.state=Car.OK;m.idleFor(java.time.Duration.ofSeconds(10));assertEquals(1,told[0]);assertTrue(Link.lastTimes(c).contains("차 응답 ")&&!Link.lastTimes(c).contains("기다"));int n=Car.asked;m.idleFor(java.time.Duration.ofSeconds(170));assertEquals("with the car: every 3 minutes",n,Car.asked);
  Car.state=Car.NO_WIFI;m.idleFor(java.time.Duration.ofMinutes(30));assertTrue("away: a few times only",Car.asked-n<=8);Car.state=Car.UNREACHABLE;n=Car.asked;l.soon(0);m.idleFor(java.time.Duration.ofMinutes(60));assertTrue(Car.asked-n<=38);l.close();Car.state=Car.NO_WIFI;Car.here=false;}
 @Test public void noInternet()throws Exception{says=at(37.55,127.05);net=false;assertEquals(Car.OK,Link.round(c,ask));assertEquals(Link.FAILED,Link.said);assertEquals(1,car.size());net=true;Link.round(c,ask);assertEquals(Link.GOT,Link.said);}
}
