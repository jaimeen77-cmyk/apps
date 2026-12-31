package kr.hudredline.message;
import android.content.*; import java.util.*;
/** The car, for CallsTest: only what would be sent. */
final class Car { static final int OK=0,NO_WIFI=2,UNREACHABLE=3,OFF=4; interface Done{void result(int c);} static List<String> sent=new ArrayList<>(),sames=new ArrayList<>(); static List<Boolean> replies=new ArrayList<>(); static List<Object> pictures=new ArrayList<>();
 static SharedPreferences prefs(Context c){return c.getSharedPreferences("car",0);} static boolean paired(Context c){return paired;} static boolean paired=true; static boolean near(Context c){return false;} static int link=OK; static void look(Context c,Done d){d.result(paired?link:NOT_PAIRED);}
 static boolean pair(Context c,android.net.Uri u){return true;} static final int NOT_PAIRED=1,WRONG_KEY=5,CLOSED=7,OLD=8,WRONG_CODE=9,TRIES=10,AGAIN=11; static int find=OK,enter=OK; static String typed;
 static void find(Context c,Done d){d.result(find);} static void enter(Context c,String s,Done d){typed=s;if(enter==OK)paired=true;d.result(enter);}
 static boolean register(Context c,String u,String k){prefs(c).edit().putString("url",u).putString("key",k).commit();return true;}
 static List<org.json.JSONObject> offers=new ArrayList<>(); static boolean answered;
 static void call(Context c,String app,String who,boolean v,boolean on,boolean was,org.json.JSONObject offer,Done d){answered=was;if(on)offers.add(offer);sent.add((on?"ring ":"end ")+app+" "+who);if(d!=null)d.result(0);}
 /** (1.13) The car's side of the saved screens: what it answers to a question, or a code. */
 interface Asked{Object to(org.json.JSONObject o)throws Exception;} static volatile Asked screens=o->UNREACHABLE; static volatile int screensAsked;
 static org.json.JSONObject screens(Context c,org.json.JSONObject o,int ms,int[] code)throws Exception{screensAsked++;Object r=screens.to(new org.json.JSONObject(o.toString()));if(r instanceof Integer){code[0]=(Integer)r;return null;}code[0]=OK;return (org.json.JSONObject)r;}
 /** (1.24) */ static volatile Asked cams=o->UNREACHABLE; static org.json.JSONObject cams(Context c,byte[] file,int[] code)throws Exception{Object r=cams.to(file==null?null:new org.json.JSONObject().put("n",file.length));if(r instanceof Integer){code[0]=(Integer)r;return null;}code[0]=OK;return (org.json.JSONObject)r;} static final int TOO_LONG=6;
 /** (1.44) */ static volatile Asked words=o->UNREACHABLE; static org.json.JSONObject lyrics(Context c,org.json.JSONObject o,int ms,int[] code)throws Exception{Object r=words.to(new org.json.JSONObject(o.toString()));if(r instanceof Integer){code[0]=(Integer)r;return null;}code[0]=OK;return (org.json.JSONObject)r;}
 static int state=NO_WIFI,asked; static boolean here; static boolean maybeNear(Context c){return here;}
 static void link(Context c,Done d){asked++;if(d!=null)d.result(state);}
 static void plan(Context c,Done d){sent.add("plan");if(d!=null)d.result(plan);} static int plan=OK;
 static void send(Context c,String app,String who,String room,String text,String same,Object picture,boolean reply,Done d){replies.add(reply);sent.add("msg "+app+" "+who);sames.add(same);pictures.add(picture);if(d!=null)d.result(0);} }
