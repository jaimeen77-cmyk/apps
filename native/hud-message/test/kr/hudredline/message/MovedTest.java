package kr.hudredline.message;
import android.content.Context; import android.net.Network; import android.os.SystemClock; import java.time.Duration; import java.util.*;
import org.junit.*; import org.junit.runner.RunWith; import org.robolectric.*; import org.robolectric.annotation.Config; import org.robolectric.shadows.ShadowNetwork;
import static org.junit.Assert.*;
/** (1.42) The registered car at another address: found again by its key, without registering. */
@RunWith(RobolectricTestRunner.class) @Config(sdk=34,manifest=Config.NONE)
public class MovedTest {
 private Context c; private final Moved.Around real=Moved.around; private final List<Integer> asked=new ArrayList<>(); private final Map<String,String> cars=new HashMap<>(); private String gate; private Network wifi; private boolean hotspot;
 @Before public void up(){c=RuntimeEnvironment.getApplication();wifi=ShadowNetwork.newInstance(7);gate="192.168.43.1";Car.prefs(c).edit().clear().putString("url","http://192.168.24.1:18889").putString("key","mine").commit();Moved.again();
  Moved.around=new Moved.Around(){
   @Override public void places(Context x,Map<String,Network> first,Map<String,Network> rest){if(gate==null)return;if(!hotspot)first.put(gate,wifi);String net=gate.substring(0,gate.lastIndexOf('.')+1);for(int i=1;i<255;i++)rest.put(net+i,hotspot?null:wifi);}
   @Override public List<Pair.Found> cars(Map<String,Network> where,boolean first){asked.add(where.size());List<Pair.Found> l=new ArrayList<>();cars.forEach((ip,k)->{if(where.containsKey(ip))l.add(new Pair.Found("http://"+ip+":18889",where.get(ip),"off".equals(k)?Car.OFF:Car.CLOSED));});return l;}
   @Override public boolean ours(Pair.Found f,String key){return key.equals(cars.get(f.url.substring(7,f.url.lastIndexOf(':'))));}};}
 @After public void down(){Moved.around=real;}
 private String url(){return Car.prefs(c).getString("url",null);}
 private static void later(int s){SystemClock.sleep(s*1000L);}
 @Test public void found(){cars.put("192.168.43.1","mine");assertEquals(Moved.FOUND,Moved.look(c,false));assertEquals("http://192.168.43.1:18889",url());assertEquals("mine",Car.prefs(c).getString("key",null));assertEquals("its gateway alone",Arrays.asList(1),asked);assertTrue(Car.prefs(c).getLong("wifiAt",0)>0);}
 @Test public void another(){cars.put("192.168.43.1","another car's");assertEquals(Moved.LOOKING,Moved.look(c,true));assertEquals("http://192.168.24.1:18889",url());cars.put("192.168.43.1","off");later(21);assertEquals(Moved.LOOKING,Moved.look(c,true));assertEquals("http://192.168.24.1:18889",url());}
 @Test public void hotspot(){hotspot=true;cars.put("192.168.43.77","mine");assertEquals("the car on this phone's hotspot, in the background too",Moved.FOUND,Moved.look(c,false));assertEquals("http://192.168.43.77:18889",url());}
 @Test public void allOnlyWhileOpen(){cars.put("192.168.43.77","mine");for(int i=0;i<Moved.MOST;i++){assertEquals(Moved.LOOKING,Moved.look(c,false));later(21);}assertEquals(Collections.nCopies(Moved.MOST,1),asked);assertEquals("often enough here",Moved.NO,Moved.look(c,false));
  Moved.again();assertEquals(Moved.FOUND,Moved.look(c,true));assertEquals("http://192.168.43.77:18889",url());}
 @Test public void notTooOften(){assertEquals(Moved.LOOKING,Moved.look(c,false));later(5);assertEquals(Moved.LOOKING,Moved.look(c,false));assertEquals(1,asked.size());gate="10.0.5.1";assertEquals("another network: at once",Moved.LOOKING,Moved.look(c,false));assertEquals(2,asked.size());gate=null;assertEquals(Moved.NO,Moved.look(c,false));
  gate="10.0.5.1";Car.prefs(c).edit().clear().commit();assertEquals("not registered",Moved.NO,Moved.look(c,true));}
 /** What the car says of itself on the app's own way: the key proves it (Pair.ours), against the helper's messages.js when HELPER is set. */
 @Test public void helper(){String u=System.getenv("HELPER"),k=System.getenv("HELPER_KEY");Assume.assumeTrue(u!=null&&k!=null);Pair.Found f=Pair.there(u,null,2000);assertNotNull(f);assertEquals(Car.CLOSED,f.code);assertTrue(Pair.ours(f,k));assertFalse(Pair.ours(f,(k.charAt(0)=='A'?"B":"A")+k.substring(1)));}
}
