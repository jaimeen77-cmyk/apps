package kr.hudredline.message;
import android.content.*; import android.database.*; import android.net.Uri; import java.time.Duration;
import org.junit.*; import org.junit.runner.RunWith; import org.robolectric.*; import org.robolectric.annotation.Config; import org.robolectric.shadows.ShadowLooper;
import static org.junit.Assert.*;
/** (1.45) Android Auto connected: the car looked for at once and not given up. */
@RunWith(RobolectricTestRunner.class) @Config(sdk=34,manifest=Config.NONE)
public class AutoTest {
 static int type; static class Host extends ContentProvider{public boolean onCreate(){return true;}public Cursor query(Uri u,String[] p,String s,String[] a,String o){MatrixCursor m=new MatrixCursor(new String[]{Auto.COLUMN});m.addRow(new Object[]{type});return m;}
  public String getType(Uri u){return null;}public Uri insert(Uri u,ContentValues v){return null;}public int delete(Uri u,String s,String[] a){return 0;}public int update(Uri u,ContentValues v,String s,String[] a){return 0;}}
 Context c; ShadowLooper m; Link l;
 @Before public void up(){type=0;Auto.on=false;Car.paired=true;Car.asked=0;Car.state=Car.UNREACHABLE;c=RuntimeEnvironment.getApplication();m=ShadowLooper.shadowMainLooper();}
 @After public void down(){if(l!=null)l.close();Car.state=Car.NO_WIFI;Auto.on=false;}
 void tell(int t)throws Exception{type=t;c.sendBroadcast(new Intent(Auto.TOLD));for(int i=0;i<100&&Auto.on!=(t==2);i++){m.idle();Thread.sleep(10);}m.idle();assertEquals(t==2,Auto.on);}
 int in(int s){int n=Car.asked;m.idleFor(Duration.ofSeconds(s));return Car.asked-n;}
 @Test public void atOnce()throws Exception{Robolectric.setupContentProvider(Host.class,"androidx.car.app.connection");l=new Link(c);l.listen();
  in(3600);assertEquals("given up without it",0,in(600));
  int n=Car.asked;tell(2);assertEquals("at once",n+1,Car.asked);assertTrue(in(60)>=11);in(3600);assertTrue("still looked for",in(600)>=18);
  Car.state=Car.OK;in(31);int k=in(180);assertTrue("with the car "+k,k>=3&&k<=4);
  tell(0);in(60);k=in(1800);assertTrue("without it "+k,k<=10);}
 @Test public void without()throws Exception{assertFalse("no Android Auto here",Auto.read(c));Robolectric.setupContentProvider(Host.class,"androidx.car.app.connection");type=1;assertFalse("the app runs in a car itself",Auto.read(c));type=2;assertTrue(Auto.read(c));}
 @Test public void closed()throws Exception{Robolectric.setupContentProvider(Host.class,"androidx.car.app.connection");l=new Link(c);l.listen();tell(2);l.close();assertFalse(Auto.on);assertEquals(0,in(600));}
}
